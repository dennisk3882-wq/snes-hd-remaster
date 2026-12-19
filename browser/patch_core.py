"""Small, pinned-core instrumentation: native primary-layer depth + OAM metadata.

The browser may suppress explicitly assigned own sprite poses on the main screen
before compositing. No game-specific code, tiles or character data are added.
"""
from pathlib import Path
import sys
p=Path(sys.argv[1])/'gfx.cpp'
s=p.read_text()
def once(a,b):
 global s
 if s.count(a)!=1: raise RuntimeError(f'Pinned core changed: expected one anchor {a[:90]!r}, got {s.count(a)}')
 s=s.replace(a,b)
once('static void DrawOBJS (int);',
'''extern "C" void browser_begin_frame();
extern "C" void browser_record_depth(const uint8 *, unsigned, unsigned, unsigned, unsigned, unsigned, unsigned, unsigned);
extern "C" bool browser_record_obj(unsigned, int, int, unsigned, unsigned, unsigned, unsigned, unsigned, unsigned, unsigned);
extern "C" int browser_pair_slots();
extern "C" void browser_pair_prepare(const int32_t*, const int32_t*, unsigned);
static void DrawOBJS (int);''')
once('memset(GFX.ZBuffer, 0, GFX.ScreenSize);',
'''memset(GFX.ZBuffer, 0, GFX.ScreenSize);
        browser_begin_frame();''')
once('RenderScreen(FALSE);',
'''RenderScreen(FALSE);
        browser_record_depth(GFX.ZBuffer, GFX.PPL, GFX.StartY, GFX.EndY,
            IPPU.RenderedScreenWidth, PPU.BGMode, PPU.BG3Priority,
            (!IPPU.DoubleHeightPixels && !GFX.DoInterlace) ? 1 : 0);''')
once('''	int sprite_limit = (Settings.MaxSpriteTilesPerLine == 128) ? 128 : 32;

	for (uint32 Y = GFX.StartY, Offset = Y * GFX.PPL;''',
'''	int sprite_limit = (Settings.MaxSpriteTilesPerLine == 128) ? 128 : 32;
    static const unsigned smallH[8] = {8,8,8,16,16,32,32,32};
    static const unsigned largeH[8] = {16,32,64,32,64,64,64,32};
    bool mainProgressive = GFX.DB == GFX.ZBuffer && PixWidth == 1 && !IPPU.DoubleHeightPixels && !GFX.DoInterlace && PPU.BGMode <= 4;
    // A lower OBJ palette never uses OBJ color math. Full coverage must still
    // be verified against the actual renderer clip segments (including color windows).
    int covered = 0;
    for (unsigned i=0;i<GFX.Clip[4].Count;i++) {
        if (GFX.Clip[4].Left[i]>covered || !(GFX.Clip[4].DrawMode[i]&1)) break;
        if (GFX.Clip[4].Right[i]>covered) covered=GFX.Clip[4].Right[i];
    }
    bool pairPass = mainProgressive && covered>=256 && PPU.Brightness==15;
    int pairSlots = browser_pair_slots();
    if (mainProgressive && pairSlots>=0) {
        int32_t v[2][8];
        for (int j=0;j<2;j++) {
            unsigned k=(pairSlots>>(j*8))&127;
            v[j][0]=PPU.OBJ[k].HPos;v[j][1]=PPU.OBJ[k].VPos;
            v[j][2]=GFX.OBJWidths[k];v[j][3]=PPU.OBJ[k].Size ? largeH[PPU.OBJSizeSelect&7] : smallH[PPU.OBJSizeSelect&7];
            v[j][4]=PPU.OBJ[k].Name;v[j][5]=PPU.OBJ[k].Palette;v[j][6]=PPU.OBJ[k].Priority;
            v[j][7]=(PPU.OBJ[k].HFlip?1:0)|(PPU.OBJ[k].VFlip?2:0);
        }
        browser_pair_prepare(v[0],v[1],pairPass && (!(Memory.FillRAM[0x2131]&0x10) || v[0][5]<4));
    }

	for (uint32 Y = GFX.StartY, Offset = Y * GFX.PPL;''')
once('''			int	BaseTile = (((GFX.OBJLines[Y].OBJ[I].Line << 1) + (PPU.OBJ[S].Name & 0xf0)) & 0xf0) | (PPU.OBJ[S].Name & 0x100) | (PPU.OBJ[S].Palette << 10);''',
'''            // The main-screen OAM observation does not alter the game state.
            // Suppression is opt-in and limited to standard progressive PPU
            // modes without OBJ/color-window blending.
            if (GFX.DB == GFX.ZBuffer && PixWidth == 1 && !IPPU.DoubleHeightPixels && !GFX.DoInterlace) {
                unsigned height = PPU.OBJ[S].Size ? largeH[PPU.OBJSizeSelect & 7] : smallH[PPU.OBJSizeSelect & 7];
                unsigned supported = PPU.BGMode <= 4 && !(Memory.FillRAM[0x212e] & 0x10)
                    && !(Memory.FillRAM[0x2131] & 0x10) && !(Memory.FillRAM[0x2130] & 0xc0);
                if (browser_record_obj((unsigned)S, PPU.OBJ[S].HPos, PPU.OBJ[S].VPos,
                    GFX.OBJWidths[S], height, PPU.OBJ[S].Name, PPU.OBJ[S].Palette,
                    PPU.OBJ[S].Priority, (PPU.OBJ[S].HFlip ? 1 : 0) | (PPU.OBJ[S].VFlip ? 2 : 0), (supported?1:0) | ((pairPass && (!(Memory.FillRAM[0x2131]&0x10) || PPU.OBJ[S].Palette<4))?2:0)))
                    continue;
            }

			int	BaseTile = (((GFX.OBJLines[Y].OBJ[I].Line << 1) + (PPU.OBJ[S].Name & 0xf0)) & 0xf0) | (PPU.OBJ[S].Name & 0x100) | (PPU.OBJ[S].Palette << 10);''')
p.write_text(s)
print('Pinned PPU hooks applied')
