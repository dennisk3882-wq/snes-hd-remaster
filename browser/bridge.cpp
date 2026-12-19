#include <stdint.h>
#include <stddef.h>
#include <string.h>
#include <emscripten.h>
#include "libretro.h"
static uint16_t pixels[512*512];
static int16_t samples[32768];
static unsigned w,h,buttons,nAudio;
static int format=RETRO_PIXEL_FORMAT_0RGB1555;
static bool loaded=false;
static retro_system_av_info av{};
static bool env(unsigned cmd,void* data){
 if(!data)return false;
 if(cmd==RETRO_ENVIRONMENT_SET_PIXEL_FORMAT){format=*(int*)data;return format==RETRO_PIXEL_FORMAT_RGB565||format==RETRO_PIXEL_FORMAT_0RGB1555;}
 if(cmd==RETRO_ENVIRONMENT_GET_CAN_DUPE){*(bool*)data=true;return true;}
 if(cmd==RETRO_ENVIRONMENT_GET_SYSTEM_DIRECTORY||cmd==RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY){*(const char**)data="/";return true;}
 return false;
}
static void video(const void* data,unsigned width,unsigned height,size_t pitch){
 if(!data||width>512||height>512||pitch<width*2)return;
 w=width;h=height;
 for(unsigned y=0;y<h;y++)memcpy(pixels+y*w,(const char*)data+y*pitch,w*2);
}
static void audio(int16_t l,int16_t r){if(nAudio<16384){samples[nAudio*2]=l;samples[nAudio*2+1]=r;++nAudio;}}
static size_t batch(const int16_t* p,size_t n){if(p){size_t copy=n<16384-nAudio?n:16384-nAudio;memcpy(samples+nAudio*2,p,copy*4);nAudio+=copy;}return n;}
static void poll(){}
static int16_t input(unsigned p,unsigned d,unsigned i,unsigned id){return p==0&&d==RETRO_DEVICE_JOYPAD&&id<16?((buttons>>id)&1):0;}
extern "C" {
EMSCRIPTEN_KEEPALIVE int boot(const void* rom,size_t size){
 if(loaded){retro_unload_game();retro_deinit();loaded=false;}
 w=h=nAudio=buttons=0;
 if(!rom||size<1024)return 0;
 retro_set_environment(env);retro_set_video_refresh(video);retro_set_audio_sample(audio);retro_set_audio_sample_batch(batch);retro_set_input_poll(poll);retro_set_input_state(input);retro_init();
 retro_game_info info={};info.data=rom;info.size=size;info.path="game.sfc";
 if(!retro_load_game(&info)){retro_deinit();return 0;}
 loaded=true;retro_set_controller_port_device(0,RETRO_DEVICE_JOYPAD);retro_get_system_av_info(&av);return 1;
}
EMSCRIPTEN_KEEPALIVE void frame(unsigned keys){if(loaded){buttons=keys;nAudio=0;retro_run();}}
EMSCRIPTEN_KEEPALIVE void shutdown(){if(loaded){retro_unload_game();retro_deinit();loaded=false;}}
EMSCRIPTEN_KEEPALIVE uintptr_t framebuffer(){return (uintptr_t)pixels;}
EMSCRIPTEN_KEEPALIVE unsigned width(){return w;}
EMSCRIPTEN_KEEPALIVE unsigned height(){return h;}
EMSCRIPTEN_KEEPALIVE int pixel_format(){return format;}
EMSCRIPTEN_KEEPALIVE double fps(){return loaded?av.timing.fps:0;}
EMSCRIPTEN_KEEPALIVE double sample_rate(){return loaded?av.timing.sample_rate:0;}
EMSCRIPTEN_KEEPALIVE uintptr_t audio_buffer(){return (uintptr_t)samples;}
EMSCRIPTEN_KEEPALIVE unsigned audio_count(){return nAudio;}
}
