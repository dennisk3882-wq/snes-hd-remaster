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
static void DrawOBJS (int);''')
once('memset(GFX.ZBuffer, 0, GFX.ScreenSize);',
'''memset(GFX.ZBuffer, 0, GFX.ScreenSize);
        browser_begin_frame();''')
once('RenderScreen(FALSE);',
'''RenderScreen(FALSE);
        browser_record_depth(GFX.ZBuffer, GFX.PPL, GFX.StartY, GFX.EndY,
            IPPU.RenderedScreenWidth, PPU.BGMode, PPU.BG3Priority,
            (!IPPU.DoubleHeightPixels && !GFX.DoInterlace) ? 1 : 0);''')
once('''			int	BaseTile = (((GFX.OBJLines[Y].OBJ[I].Line << 1) + (PPU.OBJ[S].Name & 0xf0)) & 0xf0) | (PPU.OBJ[S].Name & 0x100) | (PPU.OBJ[S].Palette << 10);''',
'''            // The main-screen OAM observation does not alter the game state.
            // Suppression is opt-in and limited to standard progressive PPU
            // modes without OBJ/color-window blending.
            if (GFX.DB == GFX.ZBuffer && PixWidth == 1 && !IPPU.DoubleHeightPixels && !GFX.DoInterlace) {
                static const unsigned smallH[8] = {8,8,8,16,16,32,32,32};
                static const unsigned largeH[8] = {16,32,64,32,64,64,64,32};
                unsigned height = PPU.OBJ[S].Size ? largeH[PPU.OBJSizeSelect & 7] : smallH[PPU.OBJSizeSelect & 7];
                unsigned supported = PPU.BGMode <= 4 && !(Memory.FillRAM[0x212e] & 0x10)
                    && !(Memory.FillRAM[0x2131] & 0x10) && !(Memory.FillRAM[0x2130] & 0xc0);
                if (browser_record_obj((unsigned)S, PPU.OBJ[S].HPos, PPU.OBJ[S].VPos,
                    GFX.OBJWidths[S], height, PPU.OBJ[S].Name, PPU.OBJ[S].Palette,
                    PPU.OBJ[S].Priority, (PPU.OBJ[S].HFlip ? 1 : 0) | (PPU.OBJ[S].VFlip ? 2 : 0), supported))
                    continue;
            }

			int	BaseTile = (((GFX.OBJLines[Y].OBJ[I].Line << 1) + (PPU.OBJ[S].Name & 0xf0)) & 0xf0) | (PPU.OBJ[S].Name & 0x100) | (PPU.OBJ[S].Palette << 10);''')
p.write_text(s)
print('Pinned PPU hooks applied')
