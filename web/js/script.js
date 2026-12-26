/*
 * Copyright (C) 2017 Ben Smith
 *
 * This software may be modified and distributed under the terms
 * of the MIT license.  See the LICENSE file for details.
 */
"use strict";

const ENABLE_REWIND = true;
const ENABLE_PAUSE = false;
const ENABLE_SWITCH_PALETTES = true;
const OSGP_DEADZONE = 0.1; // On screen gamepad deadzone range
const DEFAULT_WEB_CONFIG = {
  rom: "rom/game.gb",
  colorCorrection: "default",
  customControls: {},
};

const toBinjgbColorCorrection = (colorCorrection) => {
  // 0: none, 1: Sameboy "Emulate Hardware", 2: Gambatte/Gameboy Online
  if (colorCorrection === "none") {
    return 0;
  }
  return 2;
};

let webConfig = DEFAULT_WEB_CONFIG;
const webConfigPromise = fetch("gbstudio.json")
  .then((response) => response.json())
  .catch(() => DEFAULT_WEB_CONFIG);

// List of DMG palettes to switch between. By default it includes all 84
// built-in palettes. If you want to restrict this, change it to an array of
// the palettes you want to use and change DEFAULT_PALETTE_IDX to the index of the
// default palette in that list.
//
// Example: (only allow one palette with index 16):
//   const DEFAULT_PALETTE_IDX = 0;
//   const PALETTES = [16];
//
// Example: (allow three palettes, 16, 32, 64, with default 32):
//   const DEFAULT_PALETTE_IDX = 1;
//   const PALETTES = [16, 32, 64];
//
const DEFAULT_PALETTE_IDX = 83;
const PALETTES = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
  22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
  41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59,
  60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78,
  79, 80, 81, 82, 83,
];

const RESULT_OK = 0;
const RESULT_ERROR = 1;
const SCREEN_WIDTH = 160;
const SCREEN_HEIGHT = 144;
const SGB_SCREEN_WIDTH = 256;
const SGB_SCREEN_HEIGHT = 224;
const SGB_SCREEN_LEFT = (SGB_SCREEN_WIDTH - SCREEN_WIDTH) >> 1;
const SGB_SCREEN_RIGHT = (SGB_SCREEN_WIDTH + SCREEN_WIDTH) >> 1;
const SGB_SCREEN_TOP = (SGB_SCREEN_HEIGHT - SCREEN_HEIGHT) >> 1;
const SGB_SCREEN_BOTTOM = (SGB_SCREEN_HEIGHT + SCREEN_HEIGHT) >> 1;
const AUDIO_FRAMES = 4096;
const AUDIO_LATENCY_SEC = 0.1;
const MAX_UPDATE_SEC = 5 / 60;
const CPU_TICKS_PER_SECOND = 4194304;
const EVENT_NEW_FRAME = 1;
const EVENT_AUDIO_BUFFER_FULL = 2;
const EVENT_UNTIL_TICKS = 4;
const REWIND_FRAMES_PER_BASE_STATE = 45;
const REWIND_BUFFER_CAPACITY = 4 * 1024 * 1024;
const REWIND_FACTOR = 1.5;
const REWIND_UPDATE_MS = 16;
const GAMEPAD_POLLING_INTERVAL = 1000 / 60 / 4; // When activated, poll for gamepad input about ~4 times per gameboy frame (~240 times second)
const GAMEPAD_KEYMAP_STANDARD_STR = "standard"; // Try to use "standard" HTML5 mapping config if available

const $ = document.querySelector.bind(document);
let emulator = null;

const controllerEl = $("#controller");
const dpadEl = $("#controller_dpad");
const selectEl = $("#controller_select");
const startEl = $("#controller_start");
const bEl = $("#controller_b");
const aEl = $("#controller_a");

const binjgbPromise = Binjgb();

const sgbEnabled = window.location.href.includes("sgb=true");
if (sgbEnabled) {
  $("canvas").width = SGB_SCREEN_WIDTH;
  $("canvas").height = SGB_SCREEN_HEIGHT;
} else {
  $("canvas").width = SCREEN_WIDTH;
  $("canvas").height = SCREEN_HEIGHT;
}

// Extract stuff from the vue.js implementation in demo.js.
class VM {
  constructor() {
    this.ticks = 0;
    this.extRamUpdated = false;
    this.paused_ = false;
    this.volume = 0.5;
    this.palIdx = DEFAULT_PALETTE_IDX;
    this.canvas = {
      show: true,
      useSgbBorder: sgbEnabled,
      scale: 3,
    };
    this.rewind = {
      minTicks: 0,
      maxTicks: 0,
    };
    setInterval(() => {
      if (this.extRamUpdated) {
        this.updateExtRam();
        this.extRamUpdated = false;
      }
    }, 1000);
  }

  get paused() {
    return this.paused_;
  }
  set paused(newPaused) {
    let oldPaused = this.paused_;
    this.paused_ = newPaused;
    if (!emulator) return;
    if (newPaused === oldPaused) return;
    if (newPaused) {
      emulator.pause();
      this.ticks = emulator.ticks;
      this.rewind.minTicks = emulator.rewind.oldestTicks;
      this.rewind.maxTicks = emulator.rewind.newestTicks;
    } else {
      emulator.resume();
    }
  }

  togglePause() {
    this.paused = !this.paused;
  }

  updateExtRam() {
    if (!emulator) return;
    const extram = emulator.getExtRam();
    localStorage.setItem("extram", JSON.stringify(Array.from(extram)));
  }
}

const vm = new VM();

// Load a ROM.
(async function go() {
  webConfig = await webConfigPromise;
  let response = await fetch(webConfig.rom);
  let romBuffer = await response.arrayBuffer();
  const extRam = new Uint8Array(JSON.parse(localStorage.getItem("extram")));
  Emulator.start(await binjgbPromise, romBuffer, extRam);
  emulator.setBuiltinPalette(vm.palIdx);
})();

function makeWasmBuffer(module, ptr, size) {
  return new Uint8Array(module.HEAP8.buffer, ptr, size);
}

class Emulator {
  static start(module, romBuffer, extRamBuffer) {
    Emulator.stop();
    emulator = new Emulator(module, romBuffer, extRamBuffer);
    emulator.run();
  }

  static stop() {
    if (emulator) {
      emulator.destroy();
      emulator = null;
    }
  }

  constructor(module, romBuffer, extRamBuffer) {
    this.module = module;
    this.romDataPtr = this.module._malloc(romBuffer.byteLength);
    makeWasmBuffer(this.module, this.romDataPtr, romBuffer.byteLength).set(
      new Uint8Array(romBuffer)
    );
    this.e = this.module._emulator_new_simple(
      this.romDataPtr,
      romBuffer.byteLength,
      Audio.ctx.sampleRate,
      AUDIO_FRAMES,
      toBinjgbColorCorrection(webConfig.colorCorrection)
    );
    if (this.e == 0) {
      throw new Error("Invalid ROM.");
    }

    this.gamepad = new Gamepad(module, this.e);
    this.audio = new Audio(module, this.e);
    this.video = new Video(module, this.e, $("canvas"));
    this.rewind = new Rewind(module, this.e);
    this.rewindIntervalId = 0;

    this.lastRafSec = 0;
    this.leftoverTicks = 0;
    this.fps = 60;

    if (extRamBuffer) {
      this.loadExtRam(extRamBuffer);
    }

    this.bindKeys();
    this.bindTouch();

    this.touchEnabled = "ontouchstart" in document.documentElement;
    this.updateOnscreenGamepad();

    this.gamepad.init();
  }

  destroy() {
    this.gamepad.shutdown();
    this.unbindTouch();
    this.unbindKeys();
    this.cancelAnimationFrame();
    clearInterval(this.rewindIntervalId);
    this.rewind.destroy();
    this.module._emulator_delete(this.e);
    this.module._free(this.romDataPtr);
  }

  withNewFileData(cb) {
    const fileDataPtr = this.module._ext_ram_file_data_new(this.e);
    const buffer = makeWasmBuffer(
      this.module,
      this.module._get_file_data_ptr(fileDataPtr),
      this.module._get_file_data_size(fileDataPtr)
    );
    const result = cb(fileDataPtr, buffer);
    this.module._file_data_delete(fileDataPtr);
    return result;
  }

  loadExtRam(extRamBuffer) {
    this.withNewFileData((fileDataPtr, buffer) => {
      if (buffer.byteLength === extRamBuffer.byteLength) {
        buffer.set(new Uint8Array(extRamBuffer));
        this.module._emulator_read_ext_ram(this.e, fileDataPtr);
      }
    });
  }

  getExtRam() {
    return this.withNewFileData((fileDataPtr, buffer) => {
      this.module._emulator_write_ext_ram(this.e, fileDataPtr);
      return new Uint8Array(buffer);
    });
  }

  get isPaused() {
    return this.rafCancelToken === null;
  }

  pause() {
    if (!this.isPaused) {
      this.cancelAnimationFrame();
      this.audio.pause();
      this.beginRewind();
    }
  }

  resume() {
    if (this.isPaused) {
      this.endRewind();
      this.requestAnimationFrame();
      this.audio.resume();
    }
  }

  setBuiltinPalette(palIdx) {
    this.module._emulator_set_builtin_palette(this.e, PALETTES[palIdx]);
  }

  get isRewinding() {
    return this.rewind.isRewinding;
  }

  beginRewind() {
    this.rewind.beginRewind();
  }

  rewindToTicks(ticks) {
    if (this.rewind.rewindToTicks(ticks)) {
      this.runUntil(ticks);
      this.video.renderTexture();
    }
  }

  endRewind() {
    this.rewind.endRewind();
    this.lastRafSec = 0;
    this.leftoverTicks = 0;
    this.audio.startSec = 0;
  }

  set autoRewind(enabled) {
    if (enabled) {
      this.rewindIntervalId = setInterval(() => {
        const oldest = this.rewind.oldestTicks;
        const start = this.ticks;
        const delta =
          ((REWIND_FACTOR * REWIND_UPDATE_MS) / 1000) * CPU_TICKS_PER_SECOND;
        const rewindTo = Math.max(oldest, start - delta);
        this.rewindToTicks(rewindTo);
        vm.ticks = emulator.ticks;
      }, REWIND_UPDATE_MS);
    } else {
      clearInterval(this.rewindIntervalId);
      this.rewindIntervalId = 0;
    }
  }

  requestAnimationFrame() {
    this.rafCancelToken = requestAnimationFrame(this.rafCallback.bind(this));
  }

  cancelAnimationFrame() {
    cancelAnimationFrame(this.rafCancelToken);
    this.rafCancelToken = null;
  }

  run() {
    this.requestAnimationFrame();
  }

  get ticks() {
    return this.module._emulator_get_ticks_f64(this.e);
  }

  runUntil(ticks) {
    while (true) {
      const event = this.module._emulator_run_until_f64(this.e, ticks);
      if (event & EVENT_NEW_FRAME) {
        this.rewind.pushBuffer();
        this.video.uploadTexture();
      }
      if (event & EVENT_AUDIO_BUFFER_FULL && !this.isRewinding) {
        this.audio.pushBuffer();
      }
      if (event & EVENT_UNTIL_TICKS) {
        break;
      }
    }
    if (this.module._emulator_was_ext_ram_updated(this.e)) {
      vm.extRamUpdated = true;
    }
  }

  rafCallback(startMs) {
    this.requestAnimationFrame();
    let deltaSec = 0;
    if (!this.isRewinding) {
      const startSec = startMs / 1000;
      deltaSec = Math.max(startSec - (this.lastRafSec || startSec), 0);
      const startTicks = this.ticks;
      const deltaTicks =
        Math.min(deltaSec, MAX_UPDATE_SEC) * CPU_TICKS_PER_SECOND;
      const runUntilTicks = startTicks + deltaTicks - this.leftoverTicks;
      this.runUntil(runUntilTicks);
      this.leftoverTicks = (this.ticks - runUntilTicks) | 0;
      this.lastRafSec = startSec;
    }
    const lerp = (from, to, alpha) => alpha * from + (1 - alpha) * to;
    this.fps = lerp(this.fps, Math.min(1 / deltaSec, 10000), 0.3);
    this.video.renderTexture();
  }

  updateOnscreenGamepad() {
    $("#controller").style.display = this.touchEnabled ? "block" : "none";
  }

  bindTouch() {
    this.touchFuncs = {
      controller_b: this.setJoypB.bind(this),
      controller_a: this.setJoypA.bind(this),
      controller_start: this.setJoypStart.bind(this),
      controller_select: this.setJoypSelect.bind(this),
    };

    this.boundButtonTouchStart = this.buttonTouchStart.bind(this);
    this.boundButtonTouchEnd = this.buttonTouchEnd.bind(this);
    selectEl.addEventListener("touchstart", this.boundButtonTouchStart);
    selectEl.addEventListener("touchend", this.boundButtonTouchEnd);
    startEl.addEventListener("touchstart", this.boundButtonTouchStart);
    startEl.addEventListener("touchend", this.boundButtonTouchEnd);
    bEl.addEventListener("touchstart", this.boundButtonTouchStart);
    bEl.addEventListener("touchend", this.boundButtonTouchEnd);
    aEl.addEventListener("touchstart", this.boundButtonTouchStart);
    aEl.addEventListener("touchend", this.boundButtonTouchEnd);

    this.boundDpadTouchStartMove = this.dpadTouchStartMove.bind(this);
    this.boundDpadTouchEnd = this.dpadTouchEnd.bind(this);
    dpadEl.addEventListener("touchstart", this.boundDpadTouchStartMove);
    dpadEl.addEventListener("touchmove", this.boundDpadTouchStartMove);
    dpadEl.addEventListener("touchend", this.boundDpadTouchEnd);

    this.boundTouchRestore = this.touchRestore.bind(this);
    window.addEventListener("touchstart", this.boundTouchRestore);
  }

  unbindTouch() {
    selectEl.removeEventListener("touchstart", this.boundButtonTouchStart);
    selectEl.removeEventListener("touchend", this.boundButtonTouchEnd);
    startEl.removeEventListener("touchstart", this.boundButtonTouchStart);
    startEl.removeEventListener("touchend", this.boundButtonTouchEnd);
    bEl.removeEventListener("touchstart", this.boundButtonTouchStart);
    bEl.removeEventListener("touchend", this.boundButtonTouchEnd);
    aEl.removeEventListener("touchstart", this.boundButtonTouchStart);
    aEl.removeEventListener("touchend", this.boundButtonTouchEnd);

    dpadEl.removeEventListener("touchstart", this.boundDpadTouchStartMove);
    dpadEl.removeEventListener("touchmove", this.boundDpadTouchStartMove);
    dpadEl.removeEventListener("touchend", this.boundDpadTouchEnd);

    window.removeEventListener("touchstart", this.boundTouchRestore);
  }

  buttonTouchStart(event) {
    if (event.currentTarget.id in this.touchFuncs) {
      this.touchFuncs[event.currentTarget.id](true);
      event.currentTarget.classList.add("btnPressed");
      event.preventDefault();
    }
  }

  buttonTouchEnd(event) {
    if (event.currentTarget.id in this.touchFuncs) {
      this.touchFuncs[event.currentTarget.id](false);
      event.currentTarget.classList.remove("btnPressed");
      event.preventDefault();
    }
  }

  dpadTouchStartMove(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x =
      (2 * (event.targetTouches[0].clientX - rect.left)) / rect.width - 1;
    const y =
      (2 * (event.targetTouches[0].clientY - rect.top)) / rect.height - 1;

    if (Math.abs(x) > OSGP_DEADZONE) {
      if (y > x && y < -x) {
        this.setJoypLeft(true);
        this.setJoypRight(false);
      } else if (y < x && y > -x) {
        this.setJoypLeft(false);
        this.setJoypRight(true);
      }
    } else {
      this.setJoypLeft(false);
      this.setJoypRight(false);
    }

    if (Math.abs(y) > OSGP_DEADZONE) {
      if (x > y && x < -y) {
        this.setJoypUp(true);
        this.setJoypDown(false);
      } else if (x < y && x > -y) {
        this.setJoypUp(false);
        this.setJoypDown(true);
      }
    } else {
      this.setJoypUp(false);
      this.setJoypDown(false);
    }
    event.preventDefault();
  }

  dpadTouchEnd(event) {
    this.setJoypLeft(false);
    this.setJoypRight(false);
    this.setJoypUp(false);
    this.setJoypDown(false);
    event.preventDefault();
  }

  touchRestore() {
    this.touchEnabled = true;
    this.updateOnscreenGamepad();
  }

  bindKeys() {
    this.keyFuncs = {
      backspace: this.keyRewind.bind(this),
      " ": this.keyPause.bind(this),
      "[": this.keyPrevPalette.bind(this),
      "]": this.keyNextPalette.bind(this),
    };

    const customControls = webConfig.customControls || {};
    if (customControls.down && customControls.down.length > 0) {
      customControls.down.forEach((k) => {
        this.keyFuncs[String(k).toLowerCase()] = this.setJoypDown.bind(this);
      });
    } else {
      this.keyFuncs["arrowdown"] = this.setJoypDown.bind(this);
      this.keyFuncs["s"] = this.setJoypDown.bind(this);
    }

    if (customControls.left && customControls.left.length > 0) {
      customControls.left.forEach((k) => {
        this.keyFuncs[String(k).toLowerCase()] = this.setJoypLeft.bind(this);
      });
    } else {
      this.keyFuncs["arrowleft"] = this.setJoypLeft.bind(this);
      this.keyFuncs["a"] = this.setJoypLeft.bind(this);
    }

    if (customControls.right && customControls.right.length > 0) {
      customControls.right.forEach((k) => {
        this.keyFuncs[String(k).toLowerCase()] = this.setJoypRight.bind(this);
      });
    } else {
      this.keyFuncs["arrowright"] = this.setJoypRight.bind(this);
      this.keyFuncs["d"] = this.setJoypRight.bind(this);
    }

    if (customControls.up && customControls.up.length > 0) {
      customControls.up.forEach((k) => {
        this.keyFuncs[String(k).toLowerCase()] = this.setJoypUp.bind(this);
      });
    } else {
      this.keyFuncs["arrowup"] = this.setJoypUp.bind(this);
      this.keyFuncs["w"] = this.setJoypUp.bind(this);
    }

    if (customControls.a && customControls.a.length > 0) {
      customControls.a.forEach((k) => {
        this.keyFuncs[String(k).toLowerCase()] = this.setJoypA.bind(this);
      });
    } else {
      this.keyFuncs["z"] = this.setJoypA.bind(this);
      this.keyFuncs["j"] = this.setJoypA.bind(this);
      this.keyFuncs["alt"] = this.setJoypA.bind(this);
    }

    if (customControls.b && customControls.b.length > 0) {
      customControls.b.forEach((k) => {
        this.keyFuncs[String(k).toLowerCase()] = this.setJoypB.bind(this);
      });
    } else {
      this.keyFuncs["x"] = this.setJoypB.bind(this);
      this.keyFuncs["k"] = this.setJoypB.bind(this);
      this.keyFuncs["control"] = this.setJoypB.bind(this);
    }

    if (customControls.start && customControls.start.length > 0) {
      customControls.start.forEach((k) => {
        this.keyFuncs[String(k).toLowerCase()] = this.setJoypStart.bind(this);
      });
    } else {
      this.keyFuncs["enter"] = this.setJoypStart.bind(this);
    }

    if (customControls.select && customControls.select.length > 0) {
      customControls.select.forEach((k) => {
        this.keyFuncs[String(k).toLowerCase()] = this.setJoypSelect.bind(this);
      });
    } else {
      this.keyFuncs["shift"] = this.setJoypSelect.bind(this);
    }

    this.boundKeyDown = this.keyDown.bind(this);
    this.boundKeyUp = this.keyUp.bind(this);
    this.boundWindowBlur = this.windowBlur.bind(this);

    window.addEventListener("keydown", this.boundKeyDown);
    window.addEventListener("keyup", this.boundKeyUp);
    window.addEventListener("blur", this.boundWindowBlur);
  }

  unbindKeys() {
    window.removeEventListener("keydown", this.boundKeyDown);
    window.removeEventListener("keyup", this.boundKeyUp);
    window.removeEventListener("blur", this.boundWindowBlur); 
  }

  keyDown(event) {
    const key = event.key.toLowerCase();

    if (key === "w" && (event.metaKey || event.ctrlKey)) {
      return;
    }
    if (key in this.keyFuncs) {
      if (this.touchEnabled) {
        this.touchEnabled = false;
        this.updateOnscreenGamepad();
      }
      this.keyFuncs[key](true);
      event.preventDefault();
    }
  }

  keyUp(event) {
    const key = event.key.toLowerCase();
    if (key in this.keyFuncs) {
      this.keyFuncs[key](false);
      event.preventDefault();
    }
  }

  windowBlur() {
    this.setJoypDown(false);
    this.setJoypUp(false);
    this.setJoypLeft(false);
    this.setJoypRight(false);
    this.setJoypA(false);
    this.setJoypB(false);
    this.setJoypSelect(false);
    this.setJoypStart(false);
    if (this.isRewinding) {
      this.autoRewind = false;
      vm.paused = false;
    }
  }  

  keyRewind(isKeyDown) {
    if (!ENABLE_REWIND) {
      return;
    }
    if (this.isRewinding !== isKeyDown) {
      if (isKeyDown) {
        vm.paused = true;
        this.autoRewind = true;
      } else {
        this.autoRewind = false;
        vm.paused = false;
      }
    }
  }

  keyPause(isKeyDown) {
    if (!ENABLE_PAUSE) {
      return;
    }
    if (isKeyDown) vm.togglePause();
  }

  keyPrevPalette(isKeyDown) {
    if (!ENABLE_SWITCH_PALETTES) {
      return;
    }
    if (isKeyDown) {
      vm.palIdx = (vm.palIdx + PALETTES.length - 1) % PALETTES.length;
      emulator.setBuiltinPalette(vm.palIdx);
    }
  }

  keyNextPalette(isKeyDown) {
    if (!ENABLE_SWITCH_PALETTES) {
      return;
    }
    if (isKeyDown) {
      vm.palIdx = (vm.palIdx + 1) % PALETTES.length;
      emulator.setBuiltinPalette(vm.palIdx);
    }
  }

  setJoypDown(set) {
    this.module._set_joyp_down(this.e, set);
  }
  setJoypUp(set) {
    this.module._set_joyp_up(this.e, set);
  }
  setJoypLeft(set) {
    this.module._set_joyp_left(this.e, set);
  }
  setJoypRight(set) {
    this.module._set_joyp_right(this.e, set);
  }
  setJoypSelect(set) {
    this.module._set_joyp_select(this.e, set);
  }
  setJoypStart(set) {
    this.module._set_joyp_start(this.e, set);
  }
  setJoypB(set) {
    this.module._set_joyp_B(this.e, set);
  }
  setJoypA(set) {
    this.module._set_joyp_A(this.e, set);
  }
  serialCallback(_x) {
      // CM: Added a noop here to prevent binjgb throwing an error when
      // data is sent on link cable, can update this later
      // to send logs to GB Studio debugger
  }
}

class Gamepad {
  constructor(module, e) {
    this.module = module;
    this.e = e;
  }

  // Load a key map for gamepad-to-gameboy buttons
  bindKeys(strMapping) {
    this.GAMEPAD_KEYMAP_STANDARD = [
      {
        gb_key: "b",
        gp_button: 0,
        type: "button",
        gp_bind: this.module._set_joyp_B.bind(null, this.e),
      },
      {
        gb_key: "a",
        gp_button: 1,
        type: "button",
        gp_bind: this.module._set_joyp_A.bind(null, this.e),
      },
      {
        gb_key: "select",
        gp_button: 8,
        type: "button",
        gp_bind: this.module._set_joyp_select.bind(null, this.e),
      },
      {
        gb_key: "start",
        gp_button: 9,
        type: "button",
        gp_bind: this.module._set_joyp_start.bind(null, this.e),
      },
      {
        gb_key: "up",
        gp_button: 12,
        type: "button",
        gp_bind: this.module._set_joyp_up.bind(null, this.e),
      },
      {
        gb_key: "down",
        gp_button: 13,
        type: "button",
        gp_bind: this.module._set_joyp_down.bind(null, this.e),
      },
      {
        gb_key: "left",
        gp_button: 14,
        type: "button",
        gp_bind: this.module._set_joyp_left.bind(null, this.e),
      },
      {
        gb_key: "right",
        gp_button: 15,
        type: "button",
        gp_bind: this.module._set_joyp_right.bind(null, this.e),
      },
    ];

    this.GAMEPAD_KEYMAP_DEFAULT = [
      {
        gb_key: "a",
        gp_button: 0,
        type: "button",
        gp_bind: this.module._set_joyp_A.bind(null, this.e),
      },
      {
        gb_key: "b",
        gp_button: 1,
        type: "button",
        gp_bind: this.module._set_joyp_B.bind(null, this.e),
      },
      {
        gb_key: "select",
        gp_button: 2,
        type: "button",
        gp_bind: this.module._set_joyp_select.bind(null, this.e),
      },
      {
        gb_key: "start",
        gp_button: 3,
        type: "button",
        gp_bind: this.module._set_joyp_start.bind(null, this.e),
      },
      {
        gb_key: "up",
        gp_button: 2,
        type: "axis",
        gp_bind: this.module._set_joyp_up.bind(null, this.e),
      },
      {
        gb_key: "down",
        gp_button: 3,
        type: "axis",
        gp_bind: this.module._set_joyp_down.bind(null, this.e),
      },
      {
        gb_key: "left",
        gp_button: 0,
        type: "axis",
        gp_bind: this.module._set_joyp_left.bind(null, this.e),
      },
      {
        gb_key: "right",
        gp_button: 1,
        type: "axis",
        gp_bind: this.module._set_joyp_right.bind(null, this.e),
      },
    ];

    // Try to use the w3c "standard" gamepad mapping if available
    // (Chrome/V8 seems to do that better than Firefox)
    //
    // Otherwise use a default mapping that assigns
    // A/B/Select/Start to the first four buttons,
    // and U/D/L/R to the first two axes.
    if (strMapping === GAMEPAD_KEYMAP_STANDARD_STR) {
      this.gp.keybinds = this.GAMEPAD_KEYMAP_STANDARD;
    } else {
      this.gp.keybinds = this.GAMEPAD_KEYMAP_DEFAULT;
    }
  }

  cacheValues(gamepad) {
    // Read Buttons
    for (let k = 0; k < gamepad.buttons.length; k++) {
      // .value is for analog, .pressed is for boolean buttons
      this.gp.buttons.cur[k] =
        gamepad.buttons[k].value > 0 || gamepad.buttons[k].pressed == true;

      // Update state changed if not on first input pass
      if (this.gp.buttons.last !== undefined) {
        this.gp.buttons.changed[k] =
          this.gp.buttons.cur[k] != this.gp.buttons.last[k];
      }
    }

    // Read Axes
    for (let k = 0; k < gamepad.axes.length; k++) {
      // Decode each dpad axis into two buttons, one for each direction
      this.gp.axes.cur[k * 2] = gamepad.axes[k] < 0;
      this.gp.axes.cur[k * 2 + 1] = gamepad.axes[k] > 0;

      // Update state changed if not on first input pass
      if (this.gp.axes.last !== undefined) {
        this.gp.axes.changed[k * 2] =
          this.gp.axes.cur[k * 2] != this.gp.axes.last[k * 2];
        this.gp.axes.changed[k * 2 + 1] =
          this.gp.axes.cur[k * 2 + 1] != this.gp.axes.last[k * 2 + 1];
      }
    }

    // Save current state for comparison on next input
    this.gp.axes.last = this.gp.axes.cur.slice(0);
    this.gp.buttons.last = this.gp.buttons.cur.slice(0);
  }

  handleButton(keyBind) {
    let buttonCache;

    // Select button / axis cache based on key bind type
    if (keyBind.type === "button") {
      buttonCache = this.gp.buttons;
    } else if (keyBind.type === "axis") {
      buttonCache = this.gp.axes;
    }

    // Make sure the button exists in the cache array
    if (keyBind.gp_button < buttonCache.changed.length) {
      // Send the button state if it's changed
      if (buttonCache.changed[keyBind.gp_button]) {
        if (buttonCache.cur[keyBind.gp_button]) {
          // Gamepad Button Down
          keyBind.gp_bind(true);
        } else {
          // Gamepad Button Up
          keyBind.gp_bind(false);
        }
      }
    }
  }

  getCurrent() {
    // Chrome requires retrieving a new gamepad object
    // every time button state is queried (the existing object
    // will have stale button state). Just do that for all browsers
    let gamepad = navigator.getGamepads()[this.gp.apiID];

    if (gamepad) {
      if (gamepad.connected) {
        return gamepad;
      }
    }

    return undefined;
  }

  update() {
    let gamepad = this.getCurrent();

    if (gamepad !== undefined) {
      // Cache gamepad input values
      this.cacheValues(gamepad);

      // Loop through buttons and send changes if needed
      for (let i = 0; i < this.gp.keybinds.length; i++) {
        this.handleButton(this.gp.keybinds[i]);
      }
    } else {
      // Gamepad is no longer present, disconnect
      this.releaseGamepad();
    }
  }

  startGamepad(gamepad) {
    // Make sure it has enough buttons and axes
    if (
      gamepad.mapping === GAMEPAD_KEYMAP_STANDARD_STR ||
      (gamepad.axes.length >= 2 && gamepad.buttons.length >= 4)
    ) {
      // Save API index for polling (required by Chrome/V8)
      this.gp.apiID = gamepad.index;

      // Assign gameboy keys to the gamepad
      this.bindKeys(gamepad.mapping);

      // Start polling the gamepad for input
      this.gp.timerID = setInterval(
        () => this.update(),
        GAMEPAD_POLLING_INTERVAL
      );
    }
  }

  releaseGamepad() {
    // Stop polling the gamepad for input
    if (this.gp.timerID !== undefined) {
      clearInterval(this.gp.timerID);
    }

    // Clear previous button history and controller info
    this.gp.axes.last = undefined;
    this.gp.buttons.last = undefined;
    this.gp.keybinds = undefined;

    this.gp.apiID = undefined;
  }

  // If a gamepad was already connected on this page
  // and released, it won't fire another connect event.
  // So try to find any that might be present
  checkAlreadyConnected() {
    let gamepads = navigator.getGamepads();

    // If any gamepads are already attached to the page,
    // use the first one that is connected
    for (let idx = 0; idx < gamepads.length; idx++) {
      if (gamepads[idx] !== undefined && gamepads[idx] !== null) {
        if (gamepads[idx].connected === true) {
          this.startGamepad(gamepads[idx]);
        }
      }
    }
  }

  // Event handler for when a gamepad is connected
  eventConnected(event) {
    this.startGamepad(navigator.getGamepads()[event.gamepad.index]);
  }

  // Event handler for when a gamepad is disconnected
  eventDisconnected(event) {
    this.releaseGamepad();
  }

  // Register event connection handlers for gamepads
  init() {
    // gamepad related vars
    this.gp = {
      apiID: undefined,
      timerID: undefined,
      keybinds: undefined,
      axes: { last: undefined, cur: [], changed: [] },
      buttons: { last: undefined, cur: [], changed: [] },
    };

    // Check for previously attached gamepads that might
    // not emit a gamepadconnected() event
    this.checkAlreadyConnected();

    this.boundGamepadConnected = this.eventConnected.bind(this);
    this.boundGamepadDisconnected = this.eventDisconnected.bind(this);

    // When a gamepad connects, start polling it for input
    window.addEventListener("gamepadconnected", this.boundGamepadConnected);

    // When a gamepad disconnects, shut down polling for input
    window.addEventListener(
      "gamepaddisconnected",
      this.boundGamepadDisconnected
    );
  }

  // Release event connection handlers and settings
  shutdown() {
    this.releaseGamepad();
    window.removeEventListener("gamepadconnected", this.boundGamepadConnected);
    window.removeEventListener(
      "gamepaddisconnected",
      this.boundGamepadDisconnected
    );
  }
}

class Audio {
  constructor(module, e) {
    this.started = false;
    this.module = module;
    this.buffer = makeWasmBuffer(
      this.module,
      this.module._get_audio_buffer_ptr(e),
      this.module._get_audio_buffer_capacity(e)
    );
    this.startSec = 0;
    this.resume();

    this.boundStartPlayback = this.startPlayback.bind(this);
    window.addEventListener("keydown", this.boundStartPlayback, true);
    window.addEventListener("click", this.boundStartPlayback, true);
    window.addEventListener("touchend", this.boundStartPlayback, true);
  }

  startPlayback() {
    window.removeEventListener("touchend", this.boundStartPlayback, true);
    window.removeEventListener("keydown", this.boundStartPlayback, true);
    window.removeEventListener("click", this.boundStartPlayback, true);
    this.started = true;
    this.resume();
  }

  get sampleRate() {
    return Audio.ctx.sampleRate;
  }

  pushBuffer() {
    if (!this.started) {
      return;
    }
    const nowSec = Audio.ctx.currentTime;
    const nowPlusLatency = nowSec + AUDIO_LATENCY_SEC;
    const volume = vm.volume;
    this.startSec = this.startSec || nowPlusLatency;
    if (this.startSec >= nowSec) {
      const buffer = Audio.ctx.createBuffer(2, AUDIO_FRAMES, this.sampleRate);
      const channel0 = buffer.getChannelData(0);
      const channel1 = buffer.getChannelData(1);
      for (let i = 0; i < AUDIO_FRAMES; i++) {
        channel0[i] = (this.buffer[2 * i] * volume) / 255;
        channel1[i] = (this.buffer[2 * i + 1] * volume) / 255;
      }
      const bufferSource = Audio.ctx.createBufferSource();
      bufferSource.buffer = buffer;
      bufferSource.connect(Audio.ctx.destination);
      bufferSource.start(this.startSec);
      const bufferSec = AUDIO_FRAMES / this.sampleRate;
      this.startSec += bufferSec;
    } else {
      console.log(
        "Resetting audio (" +
          this.startSec.toFixed(2) +
          " < " +
          nowSec.toFixed(2) +
          ")"
      );
      this.startSec = nowPlusLatency;
    }
  }

  pause() {
    if (!this.started) {
      return;
    }
    Audio.ctx.suspend();
  }

  resume() {
    if (!this.started) {
      return;
    }
    Audio.ctx.resume();
  }
}

Audio.ctx = new AudioContext();

// Draw the cab only where the cartridge actually drew it. Match the two
// 8x16 body sprites in OAM, then check their painted pixels against the
// native mask. A bridge, wreck, stunt or blinking shield wins by default.
class CabDetail {
  constructor(module, machine, buffer) {
    this.read = address => module._emulator_read_mem(machine, address);
    this.frame = new Uint32Array(buffer.buffer, buffer.byteOffset, 160 * 144);
    this.rgba = new ImageData(64, 64);
    this.bytes = new Uint8Array(this.rgba.data.buffer);
    this.pixels = new Uint32Array(this.rgba.data.buffer);
    this.inks = new Uint32Array(13);
    const sheet = new Image();
    sheet.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = sheet.width;
      canvas.height = sheet.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(sheet, 0, 0);
      const data = ctx.getImageData(0, 0, sheet.width, sheet.height).data;
      this.atlas = new Uint8Array(data.length / 4);
      for (let i = 0; i < this.atlas.length; ++i) this.atlas[i] = data[i * 4];
    };
    sheet.src = "data:image/png;base64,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";
  }

  update() {
    if (!this.atlas || this.read(0xff4b) !== 119) return false;
    for (let i = 0xfe00; i < 0xfea0; i += 4) {
      const tile = this.read(i + 2);
      if (tile >= 32 || (tile & 3) || (this.read(i + 3) & 7)) continue;
      // Cab tiles start at zero, right half first. Bit 3 selects bank 1.
      this.x = this.read(i + 1) - 16;
      this.y = this.read(i) - 16;
      if (this.x < 0 || this.x > 96 || this.y < 0 || this.y > 128) continue;
      const pose = (tile >> 2) + (this.read(i + 3) & 8);
      for (let offset = pose * 64; offset < this.atlas.length; offset += 68 * 1024) {
        if (this.match(offset)) {
          this.angle = (90 * (pose % 4) + [0, 22.5, 45, -22.5][pose >> 2]) * Math.PI / 180;
          this.paint(offset);
          return true;
        }
      }
      return false;
    }
    return false;
  }

  match(offset) {
    const inks = this.inks;
    inks.fill(0);
    for (let i = 0; i < 256; ++i) {
      const ink = this.atlas[offset + (64 + (i >> 6)) * 1024 + (i & 63)];
      if (!ink) continue;
      const color = this.frame[(this.y + (i >> 4)) * 160 + this.x + (i & 15)];
      if (inks[ink] && inks[ink] !== color) return false;
      inks[ink] = color;
    }
    // A solid fade is not a visible car.
    return inks[1] !== inks[2] && inks[2] !== inks[4];
  }

  paint(offset) {
    // Average each channel independently without leaving the native palette's
    // colour space. Highlights and reflections follow all five display modes.
    const mix = (a, b) => (a & b) + (((a ^ b) & 0xfefefefe) >>> 1);
    const p = this.inks;
    p[7] = mix(p[1], p[2]);
    p[8] = mix(p[1], p[6]);
    p[9] = mix(p[6], p[2]);
    p[10] = mix(p[4], p[6]);
    p[11] = mix(p[9], p[2]);
    p[12] = mix(p[4], p[2]);
    for (let y = 0; y < 64; ++y) {
      for (let x = 0; x < 64; ++x) {
        this.pixels[y * 64 + x] = p[this.atlas[offset + y * 1024 + x]];
      }
    }
  }
}
// Light the native street pixels before either renderer scales them. Keep
// emulator memory pristine for sprite matching, screen changes and saves.
class NightView {
  constructor() {
    this.output = new Uint8ClampedArray(160 * 144 * 4);
    this.glow = new Float32Array(160 * 144);
    this.halo = [];
    this.neighbors = [-1, 1, -160, 160];
    for (let y = -6; y <= 6; ++y) {
      for (let x = -6; x <= 6; ++x) {
        const falloff = 1 - (x*x + y*y) / 36;
        if (falloff > 0) this.halo.push([160*y + x, falloff * falloff]);
      }
    }
  }

  render(frame, cab) {
    const out = this.output;
    out.set(frame);
    const glow = this.glow;
    glow.fill(0);
    // Cream highlights beside coloured walls become illuminated signs.
    // Ignore lane paint on the blue-grey asphalt and the cropped margins.
    for (let y = 6; y < 138; ++y) {
      for (let x = 6; x < 106; ++x) {
        const i = y*160 + x;
        if (frame[4*i] < 225 || frame[4*i+1] < 185) continue;
        for (const step of this.neighbors) {
          const j = i + step;
          if (frame[4*j] < 75 || frame[4*j] >= 225) continue;
          for (const [offset, weight] of this.halo) glow[i+offset] += weight;
          break;
        }
      }
    }

    const c = cab ? Math.cos(cab.angle) : 0;
    const s = cab ? Math.sin(cab.angle) : 0;
    for (let y = 9; y < 135; ++y) {
      for (let x = 7; x < 105; ++x) {
        const i = y*160 + x;
        let beam = 0;
        if (cab) {
          // Project into the cab's forward and sideways axes. The two
          // beams widen into one pool as they reach down the street.
          const dx = x - cab.x - 7.5, dy = y - cab.y - 7.5;
          const ahead = dx*c - dy*s - 6;
          if (ahead > 0 && ahead < 37) {
            const side = (Math.abs(dx*s + dy*c) - 2.5) / (2 + ahead * 0.34);
            beam = Math.max(0, 1 - side*side) * (1 - ahead/37);
          }
        }
        const p = 4*i;
        const r = frame[p], g = frame[p+1], b = frame[p+2];
        const lamp = Math.min(1, glow[i] * 0.14);
        // Keep outlines dark and put the brightest light at the source.
        const core = r >= 225 && g >= 185 ? lamp * 110 : 0;
        const light = (lamp * 64 + core + beam * 160) * Math.min(1, g / 65);
        if (r === g && g === b) {
          out[p] = out[p+1] = out[p+2] = r * 0.68 + light * 0.7;
        } else if (g > 2*r && g > 1.5*b) {
          continue; // Preserve the green navigation arrow.
        } else {
          out[p] = r * 0.48 + light;
          out[p+1] = g * 0.54 + light * 0.76;
          out[p+2] = b * 0.78 + 18 + light * 0.32;
        }
      }
    }
    return out;
  }
}

class Video {
  constructor(module, e, el) {
    this.module = module;
    this.machine = e;
    el.width = SCREEN_WIDTH * 4;
    el.height = SCREEN_HEIGHT * 4;
    // Both iPhone and Desktop Safari dont't upscale using image-rendering: pixelated
    // on webgl canvases. See https://bugs.webkit.org/show_bug.cgi?id=193895.
    // For now, default to Canvas2D.
    if (window.navigator.userAgent.match(/iPhone|iPad|15.[0-9] Safari/)) {
      this.renderer = new Canvas2DRenderer(el);
    } else {
      try {
        this.renderer = new WebGLRenderer(el);
      } catch (error) {
        console.log(`Error creating WebGLRenderer: ${error}`);
        this.renderer = new Canvas2DRenderer(el);
      }
    }
    this.buffer = makeWasmBuffer(
      this.module,
      this.module._get_frame_buffer_ptr(e),
      this.module._get_frame_buffer_size(e)
    );
    this.cab = new CabDetail(module, e, this.buffer);
    this.night = new NightView();
    this.sgbBuffer = makeWasmBuffer(
      this.module,
      this.module._get_sgb_frame_buffer_ptr(e),
      this.module._get_sgb_frame_buffer_size(e)
    );
  }

  uploadTexture() {

    const cab = this.cab.update() ? this.cab : null;
    const night = document.getElementById("keys").classList.contains("night")
      && this.module._emulator_read_mem(this.machine, 0xff4b) === 119;
    this.renderer.uploadTextures(night ? this.night.render(this.buffer, cab) : this.buffer, this.sgbBuffer);
    this.renderer.cab = cab;
  }

  renderTexture() {

    const street = this.module._emulator_read_mem(this.machine, 0xff4b) === 119;
    if (street !== this.street) {
      document.getElementById("keys").classList.toggle("driving", street);
      this.street = street;
    }
    this.renderer.renderTextures(street);
  }
}

class Canvas2DRenderer {
  constructor(el) {
    this.ctx = el.getContext("2d");
    this.imageData = this.ctx.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
    this.sgbImageData = this.ctx.createImageData(
      SGB_SCREEN_WIDTH,
      SGB_SCREEN_HEIGHT
    );

    this.overlayCanvas = document.createElement("canvas");
    this.overlayCanvas.width = SGB_SCREEN_WIDTH;
    this.overlayCanvas.height = SGB_SCREEN_HEIGHT;
    this.overlayCtx = this.overlayCanvas.getContext("2d");
  }

  uploadTextures(buffer, sgbBuffer) {
    this.imageData.data.set(buffer);
    this.sgbImageData.data.set(sgbBuffer);
  }

  renderTextures(street) {
    if (vm.canvas.useSgbBorder) {
      this.ctx.putImageData(this.imageData, SGB_SCREEN_LEFT, SGB_SCREEN_TOP);
      this.overlayCtx.putImageData(this.sgbImageData, 0, 0);
      this.ctx.drawImage(this.overlayCanvas, 0, 0);
    } else {

      this.overlayCtx.putImageData(this.imageData, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
      if (street) {
        this.ctx.drawImage(this.overlayCanvas, 7, 9, 98, 126, 0, 0, 448, 576);
        const cab = this.cab;
        if (cab) {
          this.overlayCtx.putImageData(cab.rgba, 160, 0);
          const scale = 448 / 98;
          this.ctx.drawImage(this.overlayCanvas, 160, 0, 64, 64,
              (cab.x - 7) * scale, (cab.y - 9) * scale, 16 * scale, 16 * scale);
        }
        this.ctx.drawImage(this.overlayCanvas, 112, 0, 48, 144, 448, 0, 192, 576);
      } else {
        this.ctx.drawImage(this.overlayCanvas, 0, 0, 160, 144, 0, 0, 640, 576);
      }
    }
  }
}

class WebGLRenderer {
  constructor(el) {
    const gl = (this.gl = el.getContext("webgl", {
      preserveDrawingBuffer: true,
    }));
    if (gl === null) {
      throw new Error("unable to create webgl context");
    }

    function compileShader(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(`compileShader failed: ${gl.getShaderInfoLog(shader)}`);
      }
      return shader;
    }

    const vertexShader = compileShader(
      gl.VERTEX_SHADER,
      `attribute vec2 aPos;
        attribute vec2 aTexCoord;
        varying highp vec2 vTexCoord;
        void main(void) {
          gl_Position = vec4(aPos, 0.0, 1.0);
          vTexCoord = aTexCoord;
        }`
    );
    const fragmentShader = compileShader(
      gl.FRAGMENT_SHADER,
      `varying highp vec2 vTexCoord;
        uniform sampler2D uSampler;
        uniform bool street;
        uniform highp vec2 cabOrigin;
        void main(void) {

          highp vec2 uv = vTexCoord;
          if (street && uv.x < 112.0 / 256.0)
            uv = uv * 0.875 + vec2(7.0, 9.0) / 256.0;
          gl_FragColor = texture2D(uSampler, uv);
          highp vec2 local = uv * 256.0 - cabOrigin;
          if (street && min(local.x, local.y) >= 0.0 && max(local.x, local.y) < 16.0) {
            lowp vec4 paint = texture2D(uSampler, (vec2(160.0, 0.0) + local * 4.0) / 256.0);
            if (paint.a > 0.5) gl_FragColor = paint;
          }
        }`
    );

    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`program link failed: ${gl.getProgramInfoLog(program)}`);
    }
    gl.useProgram(program);

    this.aPos = gl.getAttribLocation(program, "aPos");
    this.aTexCoord = gl.getAttribLocation(program, "aTexCoord");
    this.street = gl.getUniformLocation(program, "street");
    this.cabOrigin = gl.getUniformLocation(program, "cabOrigin");
    this.uSampler = gl.getUniformLocation(program, "uSampler");

    this.fbTexture = this.createTexture();
    this.sgbFbTexture = this.createTexture();

    const invLerpClipSpace = (x, max) => 2 * (x / max) - 1;
    const l = invLerpClipSpace(SGB_SCREEN_LEFT, SGB_SCREEN_WIDTH);
    const r = invLerpClipSpace(SGB_SCREEN_RIGHT, SGB_SCREEN_WIDTH);
    const t = -invLerpClipSpace(SGB_SCREEN_TOP, SGB_SCREEN_HEIGHT);
    const b = -invLerpClipSpace(SGB_SCREEN_BOTTOM, SGB_SCREEN_HEIGHT);
    const w = SCREEN_WIDTH / 256,
      sw = SGB_SCREEN_WIDTH / 256;
    const h = SCREEN_HEIGHT / 256,
      sh = SGB_SCREEN_HEIGHT / 256;

    const verts = new Float32Array([
      // fb only
      -1,
      -1,
      0,
      h,
      +1,
      -1,
      w,
      h,
      -1,
      +1,
      0,
      0,
      +1,
      +1,
      w,
      0,

      // sgb fb
      l,
      b,
      0,
      h,
      r,
      b,
      w,
      h,
      l,
      t,
      0,
      0,
      r,
      t,
      w,
      0,

      // sgb border
      -1,
      -1,
      0,
      sh,
      +1,
      -1,
      sw,
      sh,
      -1,
      +1,
      0,
      0,
      +1,
      +1,
      sw,
      0,
    ]);

    const buffer = gl.createBuffer();
    this.gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    gl.enableVertexAttribArray(this.aPos);
    gl.enableVertexAttribArray(this.aTexCoord);
    gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, gl.FALSE, 16, 0);
    gl.vertexAttribPointer(this.aTexCoord, 2, gl.FLOAT, gl.FALSE, 16, 8);
    gl.uniform1i(this.uSampler, 0);
  }

  createTexture() {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      256,
      256,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    return texture;
  }

  uploadTextures(buffer, sgbBuffer) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.fbTexture);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      SCREEN_WIDTH,
      SCREEN_HEIGHT,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      buffer
    );

    gl.bindTexture(gl.TEXTURE_2D, this.sgbFbTexture);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      SGB_SCREEN_WIDTH,
      SGB_SCREEN_HEIGHT,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      sgbBuffer
    );
  }

  renderTextures(street) {
    const gl = this.gl;
    gl.uniform1i(this.street, street ? 1 : 0);
    // Reuse the spare area beside the 160x144 frame in its 256x256 texture.
    const cab = this.cab;
    gl.uniform2f(this.cabOrigin, cab ? cab.x : -32, cab ? cab.y : -32);
    if (cab) {
      gl.bindTexture(gl.TEXTURE_2D, this.fbTexture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 160, 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, cab.bytes);
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0.5, 0.5, 0.5, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (vm.canvas.useSgbBorder) {
      gl.bindTexture(gl.TEXTURE_2D, this.fbTexture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 4, 4);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindTexture(gl.TEXTURE_2D, this.sgbFbTexture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 8, 4);
      gl.disable(gl.BLEND);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, this.fbTexture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
}

class Rewind {
  constructor(module, e) {
    this.module = module;
    this.e = e;
    this.joypadBufferPtr = this.module._joypad_new();
    this.statePtr = 0;
    this.bufferPtr = this.module._rewind_new_simple(
      e,
      REWIND_FRAMES_PER_BASE_STATE,
      REWIND_BUFFER_CAPACITY
    );
    this.module._emulator_set_default_joypad_callback(e, this.joypadBufferPtr);
  }

  destroy() {
    this.module._rewind_delete(this.bufferPtr);
    this.module._joypad_delete(this.joypadBufferPtr);
  }

  get oldestTicks() {
    return this.module._rewind_get_oldest_ticks_f64(this.bufferPtr);
  }

  get newestTicks() {
    return this.module._rewind_get_newest_ticks_f64(this.bufferPtr);
  }

  pushBuffer() {
    if (!this.isRewinding) {
      this.module._rewind_append(this.bufferPtr, this.e);
    }
  }

  get isRewinding() {
    return this.statePtr !== 0;
  }

  beginRewind() {
    if (this.isRewinding) return;
    this.statePtr = this.module._rewind_begin(
      this.e,
      this.bufferPtr,
      this.joypadBufferPtr
    );
  }

  rewindToTicks(ticks) {
    if (!this.isRewinding) return;
    return (
      this.module._rewind_to_ticks_wrapper(this.statePtr, ticks) === RESULT_OK
    );
  }

  endRewind() {
    if (!this.isRewinding) return;
    this.module._emulator_set_default_joypad_callback(
      this.e,
      this.joypadBufferPtr
    );
    this.module._rewind_end(this.statePtr);
    this.statePtr = 0;
  }
}
