#include <stdint.h>
#include <stddef.h>
#include <string.h>
#include <stdlib.h>
#include <emscripten.h>
#include "libretro.h"
static uint16_t pixels[512*512];
static int16_t samples[32768];
static unsigned w,h,buttons,nAudio;
static int format=RETRO_PIXEL_FORMAT_0RGB1555;
static bool loaded=false;
// Slots: all layers, backdrop only, BG1..BG4, OBJ. Each is a native
// render of the same serialized state, not image segmentation.
static uint16_t layerPixels[7][512*512];
static unsigned layerW[7],layerH[7];
static int layerFormat[7],captureSlot=-1;
static unsigned activeMask=31;
static bool layerDirty=false;
static void changeMask(unsigned mask){mask &= 31;if(mask!=activeMask){activeMask=mask;layerDirty=true;}}
// Surface provenance for ordinary 256px progressive main-screen rendering.
static uint8_t layerMap[256*512], depthMap[256*512];
static int32_t objects[128][10]; // visible,x,y,w,h,tile,palette,priority,flags,suppressed
static uint8_t allowedFigureTiles[512];
static int figureSlot=-1;
static bool figureEnabled=false;
// Generic two-part sprite configuration. This records only OAM metadata;
// no game program, game artwork, or collision logic is copied or changed.
static int pairA=-1,pairB=-1,pairTileA=-1,pairTileB=-1,pairPal=-1,pairW=0,pairH=0,pairDX=0,pairDY=0;
static bool pairReady=false;
extern "C" int browser_pair_slots(){return figureEnabled&&pairA>=0&&pairB>=0?(pairA|(pairB<<8)):-1;}
extern "C" void browser_pair_prepare(const int32_t* a,const int32_t* b,unsigned supported){
 pairReady=false;
 if(captureSlot>=0||!figureEnabled||!supported||!a||!b)return;
 // x,y,width,height,tile,palette,priority,flags; both halves must agree.
 if(a[2]!=pairW||a[3]!=pairH||b[2]!=pairW||b[3]!=pairH||
    a[4]!=pairTileA||b[4]!=pairTileB||a[5]!=pairPal||b[5]!=pairPal||
    a[6]!=b[6]||a[7]!=b[7]||b[0]-a[0]!=pairDX||((b[1]-a[1])&255)!=(pairDY&255))return;
 pairReady=true;
}

static unsigned primaryLayer(unsigned z,unsigned mode,unsigned bg3Priority){
 if(z==0||z==1)return 0;
 if(z==36||z==40||z==44||z==48)return 5;
 if(mode==0){
  if(z==47||z==43)return 1;if(z==46||z==42)return 2;
  if(z==39||z==35)return 3;if(z==38||z==34)return 4;
 }else if(mode==1){
  if(z==47||z==43)return 1;if(z==46||z==42)return 2;
  if(z==35||z==(bg3Priority?49u:39u))return 3;
 }else if(mode>=2&&mode<=4){
  if(z==47||z==39)return 1;if(z==43||z==35)return 2;
 }
 return 255;
}
extern "C" void browser_begin_frame(){
 if(captureSlot>=0)return;
 pairReady=false;memset(layerMap,255,sizeof(layerMap));memset(depthMap,255,sizeof(depthMap));memset(objects,0,sizeof(objects));
}
extern "C" void browser_record_depth(const uint8_t* depth,unsigned pitch,unsigned start,unsigned end,unsigned width,unsigned mode,unsigned priority,unsigned progressive){
 if(captureSlot>=0||!depth||width!=256||!progressive||mode>4||pitch<256||end>=512||start>end)return;
 for(unsigned y=start;y<=end;y++)for(unsigned x=0;x<256;x++){unsigned i=y*256+x,z=depth[y*pitch+x];depthMap[i]=(uint8_t)z;layerMap[i]=(uint8_t)primaryLayer(z,mode,priority);}
}
extern "C" bool browser_record_obj(unsigned slot,int x,int y,unsigned width,unsigned height,unsigned tile,unsigned palette,unsigned priority,unsigned flags,unsigned supported){
 if(captureSlot>=0||slot>=128||!width||!height||tile>=512)return false;
 y&=255;if(y>=256-(int)height)y-=256;
 bool single=figureEnabled&&(supported&1)&&figureSlot==(int)slot&&allowedFigureTiles[tile];
 bool pair=figureEnabled&&pairReady&&(supported&2)&&((int)slot==pairA||(int)slot==pairB);
 bool suppress=(single||pair)&&x>-((int)width)&&x<256&&y>-((int)height)&&y<256;
 int32_t* o=objects[slot];o[0]=1;o[1]=x;o[2]=y;o[3]=width;o[4]=height;o[5]=tile;o[6]=palette;o[7]=priority;o[8]=flags;o[9]=suppress;
 return suppress;
}

static retro_system_av_info av{};
static bool env(unsigned cmd,void* data){
 if(!data)return false;
 if(cmd==RETRO_ENVIRONMENT_SET_PIXEL_FORMAT){format=*(int*)data;return format==RETRO_PIXEL_FORMAT_RGB565||format==RETRO_PIXEL_FORMAT_0RGB1555;}
 if(cmd==RETRO_ENVIRONMENT_GET_VARIABLE_UPDATE){*(bool*)data=layerDirty;layerDirty=false;return true;}
 if(cmd==RETRO_ENVIRONMENT_GET_VARIABLE){
  retro_variable* v=(retro_variable*)data;
  if(v->key&&!strncmp(v->key,"snes9x_layer_",13)&&v->key[13]>='1'&&v->key[13]<='5'&&v->key[14]==0){
   v->value=(activeMask&(1u<<(v->key[13]-'1')))?"enabled":"disabled";return true;
  }
  return false;
 }
 if(cmd==RETRO_ENVIRONMENT_GET_CAN_DUPE){*(bool*)data=true;return true;}
 if(cmd==RETRO_ENVIRONMENT_GET_SYSTEM_DIRECTORY||cmd==RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY){*(const char**)data="/";return true;}
 return false;
}
static void video(const void* data,unsigned width,unsigned height,size_t pitch){
 if(!data||width>512||height>512||pitch<width*2)return;
 if(captureSlot>=0){
  unsigned i=(unsigned)captureSlot;layerW[i]=width;layerH[i]=height;layerFormat[i]=format;
  for(unsigned y=0;y<height;y++)memcpy(layerPixels[i]+y*width,(const char*)data+y*pitch,width*2);
  return;
 }
 w=width;h=height;
 for(unsigned y=0;y<h;y++)memcpy(pixels+y*w,(const char*)data+y*pitch,w*2);
}
static void audio(int16_t l,int16_t r){if(captureSlot>=0)return;if(nAudio<16384){samples[nAudio*2]=l;samples[nAudio*2+1]=r;++nAudio;}}
static size_t batch(const int16_t* p,size_t n){if(captureSlot>=0)return n;if(p){size_t copy=n<16384-nAudio?n:16384-nAudio;memcpy(samples+nAudio*2,p,copy*4);nAudio+=copy;}return n;}
static void poll(){}
static int16_t input(unsigned p,unsigned d,unsigned i,unsigned id){return p==0&&d==RETRO_DEVICE_JOYPAD&&id<16?((buttons>>id)&1):0;}
extern "C" {
EMSCRIPTEN_KEEPALIVE int boot(const void* rom,size_t size){
 if(loaded){retro_unload_game();retro_deinit();loaded=false;}
 w=h=nAudio=buttons=0;figureEnabled=false;figureSlot=-1;pairA=pairB=-1;pairReady=false;memset(allowedFigureTiles,0,sizeof(allowedFigureTiles));browser_begin_frame();activeMask=31;layerDirty=false;captureSlot=-1;memset(layerW,0,sizeof(layerW));memset(layerH,0,sizeof(layerH));
 if(!rom||size<1024)return 0;
 retro_set_environment(env);retro_set_video_refresh(video);retro_set_audio_sample(audio);retro_set_audio_sample_batch(batch);retro_set_input_poll(poll);retro_set_input_state(input);retro_init();
 retro_game_info info={};info.data=rom;info.size=size;info.path="game.sfc";
 if(!retro_load_game(&info)){retro_deinit();return 0;}
 loaded=true;retro_set_controller_port_device(0,RETRO_DEVICE_JOYPAD);retro_get_system_av_info(&av);return 1;
}
EMSCRIPTEN_KEEPALIVE void frame(unsigned keys){if(loaded){buttons=keys;nAudio=0;retro_run();}}
EMSCRIPTEN_KEEPALIVE uintptr_t provenance_layers(){return (uintptr_t)layerMap;}
EMSCRIPTEN_KEEPALIVE uintptr_t provenance_depth(){return (uintptr_t)depthMap;}
EMSCRIPTEN_KEEPALIVE uintptr_t provenance_objects(){return (uintptr_t)objects;}
EMSCRIPTEN_KEEPALIVE void figure_clear(){figureSlot=-1;pairA=pairB=-1;pairReady=false;figureEnabled=false;memset(allowedFigureTiles,0,sizeof(allowedFigureTiles));}
EMSCRIPTEN_KEEPALIVE void figure_slot(int slot){pairA=pairB=-1;pairReady=false;figureSlot=slot>=0&&slot<128?slot:-1;}
EMSCRIPTEN_KEEPALIVE void figure_allow(unsigned tile){if(tile<512)allowedFigureTiles[tile]=1;}
EMSCRIPTEN_KEEPALIVE void figure_enable(int enabled){figureEnabled=enabled!=0;}
EMSCRIPTEN_KEEPALIVE int figure_pair(int a,int b,int ta,int tb,int pal,int width,int height,int dx,int dy){
 if(a<0||a>=128||b<0||b>=128||a==b||ta<0||ta>511||tb<0||tb>511||pal<0||pal>7||width<8||width>64||height<8||height>64||dx<-64||dx>64||dy<-64||dy>64)return 0;
 figureSlot=-1;pairA=a;pairB=b;pairTileA=ta;pairTileB=tb;pairPal=pal;pairW=width;pairH=height;pairDX=dx;pairDY=dy;pairReady=false;return 1;
}
EMSCRIPTEN_KEEPALIVE uintptr_t work_ram(){return loaded?(uintptr_t)retro_get_memory_data(RETRO_MEMORY_SYSTEM_RAM):0;}
EMSCRIPTEN_KEEPALIVE unsigned work_ram_size(){return loaded?retro_get_memory_size(RETRO_MEMORY_SYSTEM_RAM):0;}

EMSCRIPTEN_KEEPALIVE void set_layers(unsigned mask){changeMask(mask);}
EMSCRIPTEN_KEEPALIVE unsigned get_layers(){return activeMask;}
EMSCRIPTEN_KEEPALIVE int capture_layers(){
 if(!loaded||!w||!h||captureSlot>=0)return -1;
 const size_t size=retro_serialize_size();if(!size||size>32*1024*1024)return -1;
 void* state=malloc(size);if(!state)return -1;
 if(!retro_serialize(state,size)){free(state);return -1;}
 const unsigned previousMask=activeMask,previousButtons=buttons;
 const unsigned masks[7]={31,0,1,2,4,8,16};
 bool success=true;buttons=0;
 memset(layerW,0,sizeof(layerW));memset(layerH,0,sizeof(layerH));
 for(unsigned i=0;i<7;i++){
  // Restore identical emulated state before each render. Only the PPU
  // layer filter changes. Keep the live video/audio buffer untouched.
  if(!retro_unserialize(state,size)){success=false;break;}
  changeMask(masks[i]);layerDirty=true;captureSlot=(int)i;
  retro_run();captureSlot=-1;
  if(!layerW[i]||!layerH[i]){success=false;break;}
 }
 captureSlot=-1;
 const bool restored=retro_unserialize(state,size);free(state);
 buttons=previousButtons;changeMask(previousMask);layerDirty=true;
 if(!restored){memset(layerW,0,sizeof(layerW));memset(layerH,0,sizeof(layerH));return -2;}
 if(!success){memset(layerW,0,sizeof(layerW));memset(layerH,0,sizeof(layerH));return -1;}
 return 7;
}
EMSCRIPTEN_KEEPALIVE uintptr_t layer_buffer(unsigned index){return index<7?(uintptr_t)layerPixels[index]:0;}
EMSCRIPTEN_KEEPALIVE unsigned layer_width(unsigned index){return index<7?layerW[index]:0;}
EMSCRIPTEN_KEEPALIVE unsigned layer_height(unsigned index){return index<7?layerH[index]:0;}
EMSCRIPTEN_KEEPALIVE int layer_format(unsigned index){return index<7?layerFormat[index]:-1;}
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
