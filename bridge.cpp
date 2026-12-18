#include "gfx.h"
#include "libretro.h"
#include <emscripten.h>
#include <cstdlib>

static unsigned keys;
static retro_system_av_info av;
static bool environment(unsigned cmd, void *data) {
    return cmd == RETRO_ENVIRONMENT_SET_PIXEL_FORMAT &&
        *static_cast<retro_pixel_format*>(data) == RETRO_PIXEL_FORMAT_RGB565;
}
static void video(const void *p, unsigned w, unsigned h, size_t pitch) {
    if (!p) return;
    const uintptr_t start = reinterpret_cast<uintptr_t>(GFX.Screen);
    const uintptr_t delta = reinterpret_cast<uintptr_t>(p) - start;
    const bool valid = GFX.ZBuffer && pitch == GFX.Pitch && delta / 2 + h * pitch / 2 <= GFX.ScreenSize;
    const uint8_t *depth = valid ? GFX.ZBuffer + delta / 2 : nullptr;
    EM_ASM({ Module.frame(HEAPU16,$0>>1,$1,$2,$3>>1,$4); },p,w,h,pitch,depth);
}
static size_t sound(const int16_t *p, size_t n) {
    EM_ASM({ Module.sound(HEAP16,$0>>1,$1,$2); },p,n,av.timing.sample_rate);
    return n;
}
static int16_t input(unsigned port,unsigned device,unsigned,unsigned id) {
    return !port && device == RETRO_DEVICE_JOYPAD && id<16 && (keys & (1u<<id));
}
extern "C" {
EMSCRIPTEN_KEEPALIVE double boot(void *rom, size_t n) {
    retro_set_environment(environment);
    retro_set_video_refresh(video);
    retro_set_audio_sample_batch(sound);
    retro_set_input_poll([](){});
    retro_set_input_state(input);
    retro_init();
    retro_game_info game = {"local.sfc",rom,n,nullptr};
    if (!retro_load_game(&game)) return 0;
    retro_set_controller_port_device(0,RETRO_DEVICE_JOYPAD);
    retro_get_system_av_info(&av);
    return av.timing.fps;
}
EMSCRIPTEN_KEEPALIVE void tick(unsigned mask) {
    keys = mask;
    retro_run();
}
}

extern "C" EMSCRIPTEN_KEEPALIVE void *workRam() {
    return retro_get_memory_data(RETRO_MEMORY_SYSTEM_RAM);
}
extern "C" EMSCRIPTEN_KEEPALIVE void *saveRam() {
    return retro_get_memory_data(RETRO_MEMORY_SAVE_RAM);
}
extern "C" EMSCRIPTEN_KEEPALIVE size_t saveSize() {
    return retro_get_memory_size(RETRO_MEMORY_SAVE_RAM);
}
