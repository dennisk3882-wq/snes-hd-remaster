#include <stdint.h>
#include <stddef.h>
#include <string.h>
#include <emscripten.h>
#include "libretro.h"
static uint16_t pixels[512*512];
static unsigned w,h,buttons;
static int format=RETRO_PIXEL_FORMAT_0RGB1555;
static bool env(unsigned cmd,void* data){
 if(cmd==RETRO_ENVIRONMENT_SET_PIXEL_FORMAT){format=*(int*)data;return format==RETRO_PIXEL_FORMAT_RGB565||format==RETRO_PIXEL_FORMAT_0RGB1555;}
 if(cmd==RETRO_ENVIRONMENT_GET_CAN_DUPE){*(bool*)data=true;return true;}
 if(cmd==RETRO_ENVIRONMENT_GET_SYSTEM_DIRECTORY||cmd==RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY){*(const char**)data="/";return true;}
 return false;
}
static void video(const void* data,unsigned width,unsigned height,size_t pitch){
 if(!data||width>512||height>512)return;
 w=width;h=height;
 for(unsigned y=0;y<h;y++)memcpy(pixels+y*w,(const char*)data+y*pitch,w*2);
}
static void audio(int16_t,int16_t){}
static size_t batch(const int16_t*,size_t n){return n;}
static void poll(){}
static int16_t input(unsigned p,unsigned d,unsigned i,unsigned id){return p==0&&d==RETRO_DEVICE_JOYPAD&&id<16?((buttons>>id)&1):0;}
extern "C" {
EMSCRIPTEN_KEEPALIVE int boot(const void* rom,size_t size){
 retro_set_environment(env);retro_set_video_refresh(video);retro_set_audio_sample(audio);retro_set_audio_sample_batch(batch);retro_set_input_poll(poll);retro_set_input_state(input);retro_init();
 retro_game_info info={};info.data=rom;info.size=size;info.path="game.sfc";return retro_load_game(&info);
}
EMSCRIPTEN_KEEPALIVE void frame(unsigned keys){buttons=keys;retro_run();}
EMSCRIPTEN_KEEPALIVE uintptr_t framebuffer(){return (uintptr_t)pixels;}
EMSCRIPTEN_KEEPALIVE unsigned width(){return w;}
EMSCRIPTEN_KEEPALIVE unsigned height(){return h;}
EMSCRIPTEN_KEEPALIVE int pixel_format(){return format;}
}
