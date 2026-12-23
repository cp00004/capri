(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const screen = $("cutScreen");
  if (!screen) return;

  const RATIOS = {
    "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [960, 960],
    "4:5": [864, 1080], "4:3": [1440, 1080], "3:4": [810, 1080], "21:9": [1680, 720],
  };
  const FONTS = ["Inter", "Chakra Petch", "JetBrains Mono", "Montserrat", "Bebas Neue", "Oswald", "Poppins", "Roboto", "Roboto Mono", "Space Grotesk", "Anton", "Archivo Black", "Cinzel", "DM Sans", "Fira Code", "Lato", "Merriweather", "Nunito", "Open Sans", "Outfit", "Playfair Display", "Raleway", "Rubik", "Source Sans 3", "Syne", "Work Sans", "Arial", "Arial Black", "Algerian", "Bahnschrift", "Baskerville Old Face", "Bodoni MT", "Book Antiqua", "Bookman Old Style", "Brush Script MT", "Calibri", "Cambria", "Candara", "Cascadia Code", "Century Gothic", "Comic Sans MS", "Consolas", "Constantia", "Cooper Black", "Corbel", "Courier New", "Ebrima", "Franklin Gothic", "Gadugi", "Garamond", "Georgia", "Gill Sans", "Impact", "Lucida Console", "Lucida Sans", "Magneto", "Malgun Gothic", "Microsoft YaHei", "Mistral", "Nirmala UI", "Palatino Linotype", "Papyrus", "Perpetua", "Playbill", "Rage Italic", "Rockwell", "Segoe Print", "Segoe UI", "SimSun", "Snap ITC", "Stencil", "Tahoma", "Times New Roman", "Trebuchet MS", "Verdana", "Wide Latin", "Yu Gothic"];
  const EFFECTS = [
    { id: "adaptive_sharpen", label: "Adaptive Sharpen", category: "blur", swatch: "linear-gradient(135deg,#24303b,#a8b7c2)" },
    { id: "deband", label: "Banding Cleanup", category: "color", swatch: "linear-gradient(135deg,#24303b,#a8b7c2)" },
    { id: "deflicker", label: "Flicker Reduction", category: "stylize", swatch: "linear-gradient(135deg,#24303b,#a8b7c2)" },
    { id: "nlmeans", label: "Fine Denoise", category: "blur", swatch: "linear-gradient(135deg,#24303b,#a8b7c2)" },
    { id: "none", label: "None", category: "color", swatch: "linear-gradient(135deg,#202a34,#9aaab5)" },
    { id: "brightness", label: "Brightness", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "contrast", label: "Contrast", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "saturation", label: "Saturation", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "grayscale", label: "Black & White", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "sepia", label: "Sepia", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "hue", label: "Hue Rotate", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "invert", label: "Invert", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "blur", label: "Blur", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "sharpen", label: "Sharpen", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "emboss", label: "Emboss", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "edge", label: "Edge Detect", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "threshold", label: "Threshold", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "posterize", label: "Posterize", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "colorkey", label: "Colour Key", category: "stylize", swatch: "linear-gradient(135deg,#065f46,#34d399)" },
    { id: "chromakey", label: "Chroma Key (Green Screen)", category: "stylize", swatch: "linear-gradient(135deg,#065f46,#34d399)" },
    { id: "vignette", label: "Vignette", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "letterbox", label: "Letterbox (Cinematic bars)", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "glow", label: "Glow", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "noise", label: "Film Grain", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "mosaic", label: "Mosaic (Pixelate)", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "mirror", label: "Mirror", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "colortemp", label: "Colour Temperature", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "fade", label: "Fade In / Out", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "levels", label: "Levels", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "vibrance", label: "Vibrance", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "duotone", label: "Duotone", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "solarize", label: "Solarize", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "oilpaint", label: "Oil Paint", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "pencil", label: "Pencil Sketch", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "crosshatch", label: "Crosshatch", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "halftone", label: "Halftone", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "dither", label: "Ordered Dither", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "wave", label: "Wave", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "swirl", label: "Swirl", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "fisheye", label: "Bulge / Pinch", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "ripple", label: "Ripple", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "chromatic", label: "Chromatic Aberration", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "scanlines", label: "Scan Lines", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "vhs", label: "VHS", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "oldfilm", label: "Old Film", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "lightleak", label: "Light Leak", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "glitch", label: "Glitch", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "zoomblur", label: "Zoom Blur", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "motionblur", label: "Motion Blur", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "kaleidoscope", label: "Kaleidoscope", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "extrude", label: "Extrude", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "border", label: "Border", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "shadow", label: "Drop Shadow", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "background", label: "Blurred Background", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "grade", label: "Colour Grade", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "whitebalance", label: "White Balance", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "autolevels", label: "Auto Levels", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "bleach", label: "Bleach Bypass", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "splittone", label: "Split Toning", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "clarity", label: "Clarity", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "softfocus", label: "Soft Focus", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "noisereduce", label: "Noise Reduction", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "neon", label: "Neon Glow", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "comic", label: "Comic Book", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "thermal", label: "Thermal Camera", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "xray", label: "X-Ray", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "stainedglass", label: "Stained Glass", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "skew", label: "Skew", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "tile", label: "Tile Grid", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "stretch", label: "Stretch", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "pip", label: "Picture in Picture", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "lensflare", label: "Lens Flare", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "timecode", label: "Timecode Burn-in", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "bokeh", label: "Bokeh Lights", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "exposure", label: "Exposure", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "gamma", label: "Gamma", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "curves", label: "Curves", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "channelmixer", label: "Channel Mixer", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "colorbalance", label: "Colour Balance", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "colorize", label: "Colourise", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "gradientmap", label: "Gradient Map", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "selectivecolor", label: "Selective Colour", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "infrared", label: "Infrared", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "boxblur", label: "Box Blur", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "unsharp", label: "Unsharp Mask", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "highpass", label: "High Pass", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "directionalblur", label: "Directional Blur", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "radialblur", label: "Radial Blur", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "cartoon", label: "Cartoon", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "watercolor", label: "Watercolour", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "newsprint", label: "Newsprint", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "blueprint", label: "Blueprint", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "nightvision", label: "Night Vision", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "dotmatrix", label: "Dot Matrix", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "palette", label: "Palette", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "crt", label: "CRT Screen", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "halation", label: "Halation", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "barrel", label: "Barrel / Pincushion", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "sphere", label: "Sphere", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "perspective", label: "Perspective", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "vortex", label: "Vortex", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "polar", label: "Polar Coordinates", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "noisedisplace", label: "Noise Displace", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "fracture", label: "Fracture", category: "stylize", swatch: "linear-gradient(135deg,#1e3a8a,#2dd4bf)" },
    { id: "matte", label: "Solid Colour", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "gradient", label: "Gradient Overlay", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "grid", label: "Grid Overlay", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "safearea", label: "Safe Area", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "lightrays", label: "Light Rays", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "starflare", label: "Star Filter", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "rain", label: "Rain", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "snow", label: "Snow", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "dustmotes", label: "Dust Motes", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "fire", label: "Fire", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "clouds", label: "Clouds", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "smoke", label: "Smoke", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "sparkle", label: "Sparkle", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "lumakey", label: "Luma Key", category: "stylize", swatch: "linear-gradient(135deg,#065f46,#34d399)" },
    { id: "spill", label: "Spill Suppression", category: "stylize", swatch: "linear-gradient(135deg,#065f46,#34d399)" },
    // Licensed LUT presets (rodaje-filtros .cube files, renderer EFFECT_LUTS)
    { id: "calido", label: "Cálido", category: "color", swatch: "linear-gradient(135deg,#92400e,#f59e0b)" },
    { id: "frio", label: "Frío", category: "color", swatch: "linear-gradient(135deg,#1e3a8a,#7dd3fc)" },
    { id: "cine", label: "Cine", category: "color", swatch: "linear-gradient(135deg,#111827,#d97706)" },
    { id: "dcinelike", label: "DCinelike", category: "color", swatch: "linear-gradient(135deg,#172554,#38bdf8)" },
    { id: "normalbase", label: "Normal Base", category: "color", swatch: "linear-gradient(135deg,#52525b,#d4d4d8)" },
    { id: "normalskin", label: "Normal Skin", category: "color", swatch: "linear-gradient(135deg,#9a3412,#fdba74)" },
    { id: "amberhaze", label: "Amber Haze", category: "color", swatch: "linear-gradient(135deg,#92400e,#fbbf24)" },
    { id: "caramelplum", label: "Caramel Plum", category: "color", swatch: "linear-gradient(135deg,#701a75,#e879f9)" },
    { id: "polarmint", label: "Polar Mint", category: "color", swatch: "linear-gradient(135deg,#134e4a,#5eead4)" },
    // Kadro Filters & Effects (separated into Kadro tab)
    { id: "kadro_vivid", label: "Vivid", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#dc2626,#facc15)" },
    { id: "kadro_warm", label: "Warm", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#9a3412,#fdba74)" },
    { id: "kadro_cool", label: "Cool", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#1e3a8a,#7dd3fc)" },
    { id: "kadro_bw", label: "B&W", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#18181b,#e4e4e7)" },
    { id: "kadro_noir", label: "Noir", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#000000,#71717a)" },
    { id: "kadro_sepia", label: "Sepia", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#451a03,#fde68a)" },
    { id: "kadro_vintage", label: "Vintage", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#78350f,#d6d3d1)" },
    { id: "kadro_cinematic", label: "Cinematic", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#0f172a,#d97706)" },
    { id: "kadro_faded", label: "Faded", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#52525b,#f4f4f5)" },
    { id: "kadro_dramatic", label: "Dramatic", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#09090b,#ef4444)" },
    { id: "kadro_sunset", label: "Sunset", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#7c2d12,#fb7185)" },
    { id: "kadro_neon", label: "Neon", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#4c1d95,#2dd4bf)" },
    { id: "kadro_forest", label: "Forest", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#14532d,#86efac)" },
    { id: "kadro_dream", label: "Dream", source: "kadro", category: "blur", swatch: "linear-gradient(135deg,#a855f7,#fbcfe8)" },
    { id: "kadro_duotone", label: "Duotone", source: "kadro", category: "color", swatch: "linear-gradient(135deg,#1d4ed8,#93c5fd)" },
    { id: "kadro_fx_fade", label: "Fade", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#27272a,#a1a1aa)" },
    { id: "kadro_fx_slideLeft", label: "Slide Left", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "kadro_fx_slideRight", label: "Slide Right", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "kadro_fx_slideUp", label: "Slide Up", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "kadro_fx_slideDown", label: "Slide Down", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "kadro_fx_zoomIn", label: "Zoom In", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#312e81,#2dd4bf)" },
    { id: "kadro_fx_zoomOut", label: "Zoom Out", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#312e81,#2dd4bf)" },
    { id: "kadro_fx_pop", label: "Pop", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#be123c,#fbbf24)" },
    { id: "kadro_fx_spin", label: "Spin", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "kadro_fx_blur", label: "Blur", source: "kadro", category: "blur", swatch: "linear-gradient(135deg,#334155,#cbd5e1)" },
    { id: "kadro_fx_drop", label: "Drop", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#0f766e,#5eead4)" },
    { id: "kadro_fx_whipLeft", label: "Whip Left", source: "kadro", category: "blur", swatch: "linear-gradient(135deg,#0369a1,#7dd3fc)" },
    { id: "kadro_fx_whipRight", label: "Whip Right", source: "kadro", category: "blur", swatch: "linear-gradient(135deg,#0369a1,#7dd3fc)" },
    { id: "kadro_fx_zoomBlur", label: "Zoom Blur", source: "kadro", category: "blur", swatch: "linear-gradient(135deg,#1e3a8a,#60a5fa)" },
    { id: "kadro_fx_shake", label: "Shake", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#991b1b,#fca5a5)" },
    { id: "kadro_fx_flicker", label: "Flicker", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#854d0e,#fde047)" },
    { id: "kadro_fx_swing", label: "Swing", source: "kadro", category: "stylize", swatch: "linear-gradient(135deg,#065f46,#6ee7b7)" },
    { id: "cc_amber", label: "Amber", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_amberglow", label: "Amber Glow", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_amberwarmth", label: "Amber Warmth", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_autumn", label: "Autumn", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_autumnglow", label: "Autumn Glow", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_babypink", label: "Baby Pink", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_babyblue", label: "Baby Blue", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_barbie", label: "Barbie", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_berlin", label: "Berlin", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_beverly", label: "Beverly", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_blackgold", label: "Black Gold", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_bluehour", label: "Blue Hour", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_bluesky", label: "Blue Sky", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_brightlight", label: "Bright Light", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_bronze", label: "Bronze", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_budapest", label: "Budapest", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_burgundy", label: "Burgundy", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_agfa400", label: "Agfa 400", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_n80shongkong", label: "80s Hongkong", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_n1998", label: "1998", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_n90sglow", label: "90s Glow", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_n90spop", label: "90s Pop", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_airylight", label: "Airy Light", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_airypink", label: "Airy Pink", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_alpinesun", label: "Alpine Sun", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_amalfivibe", label: "Amalfi Vibe", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_aquamarine", label: "Aquamarine", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_ashpink", label: "Ash Pink", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_azuredream", label: "Azure Dream", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_beigedusk", label: "Beige Dusk", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_beigeretro", label: "Beige Retro", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_bluefaded", label: "Blue Faded", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_bluegrey", label: "Blue Grey", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_blur2", label: "Blur 2", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_boldbright", label: "Bold & Bright", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_boldcontrast", label: "Bold Contrast", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_boldsaturation", label: "Bold Saturation", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_brightpastel", label: "Bright Pastel", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_brightenup", label: "Brighten Up", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_brownwarmth", label: "Brown Warmth", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_bubblegumterror", label: "Bubblegum Terror", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_buttercheese", label: "Butter Cheese", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_burntcoffeebeans", label: "Burnt Coffeebeans", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_autumnleaves", label: "Autumn Leaves", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_bareskin", label: "Bare Skin", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_bluemist", label: "Blue Mist", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_blueportrait", label: "Blue Portrait", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_bronzetan", label: "Bronze Tan", source: "capcut", category: "color", swatch: "linear-gradient(135deg,#0f766e,#f59e0b)" },
    { id: "cc_camerashake", label: "Camera Shake", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_blurryshake", label: "Blurry Shake", source: "capcut", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "cc_blueglitch", label: "Blue Glitch", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_ghostglitch", label: "Ghost Glitch", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_rgbshake", label: "RGB Shake", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_rgbdistort", label: "RGB Distort", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_chromaticshift", label: "Chromatic Shift", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_chromaticecho", label: "Chromatic Echo", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_vhsglitch", label: "VHS Glitch", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_vhsnoise", label: "VHS Noise", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_filmgrain", label: "Film Grain", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_filmburner", label: "Film Burner", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_filmdamage", label: "Film Damage", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_haloblur", label: "Halo Blur", source: "capcut", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "cc_haloaura", label: "Halo Aura", source: "capcut", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "cc_neon", label: "Neon", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_neonflash", label: "Neon Flash", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_disco", label: "Disco", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_lensflare", label: "Lens Flare", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_lensflash", label: "Lens Flash", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_dynamicvignette", label: "Dynamic Vignette", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_coldvignette", label: "Cold Vignette", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_maxvignette", label: "Max Vignette", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_n3huestrobe", label: "3-hue Strobe", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_colorstrobe", label: "Color Strobe", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_underwaterhaze", label: "Underwater Haze", source: "capcut", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "cc_focusfog", label: "Focus Fog", source: "capcut", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "cc_bokehboom", label: "Bokeh Boom", source: "capcut", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "cc_dreamylight", label: "Dreamy Light", source: "capcut", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "cc_swirlblur", label: "Swirl Blur", source: "capcut", category: "blur", swatch: "linear-gradient(135deg,#1e293b,#38bdf8)" },
    { id: "cc_bleachheat", label: "Bleach Heat", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
    { id: "cc_bloomwarp", label: "Bloom Warp", source: "capcut", category: "stylize", swatch: "linear-gradient(135deg,#701a75,#f43f5e)" },
  ];
  const EFFECT_IDS = new Set(EFFECTS.map((item) => item.id));
  const FILTERS = EFFECTS.filter((item) => item.category === "color" || ["adaptive_sharpen", "deflicker", "kadro_dream", "nlmeans", "none"].includes(item.id));
  const TRANSITION_TONES = {
    basic: "linear-gradient(135deg,#24303b,#a8b7c2)",
    fade: "linear-gradient(135deg,#101010,#f5f5f5)",
    wipe: "linear-gradient(135deg,#1b4660,#7be7ff)",
    slide: "linear-gradient(135deg,#293454,#c5b7ff)",
    shape: "linear-gradient(135deg,#2b173d,#ff88d0)",
    diagonal: "linear-gradient(135deg,#0f3b37,#65f5c1)",
    slice: "linear-gradient(135deg,#432111,#ffc56e)",
    wind: "linear-gradient(135deg,#18354e,#8dd7ff)",
    zoom: "linear-gradient(135deg,#4a1838,#ff6ea9)",
    digital: "linear-gradient(135deg,#17233d,#66f0ff)",
  };
  const TRANSITIONS = [
    ["cut", "Hard Cut", "basic"],
    ["dissolve", "Cross Dissolve", "basic"],
    ["blurdissolve", "Blur Dissolve", "basic"],
    ["checker", "Checkerboard Dissolve", "basic"],
    ["noisedissolve", "Noise Dissolve", "basic"],
    ["wipeleft", "Wipe Right to Left", "wipe"],
    ["wiperight", "Wipe Left to Right", "wipe"],
    ["wipeup", "Wipe Up", "wipe"],
    ["wipedown", "Wipe Down", "wipe"],
    ["featherwipe", "Feathered Wipe", "wipe"],
    ["circlewipe", "Circle Wipe (Iris)", "wipe"],
    ["diamondwipe", "Diamond Wipe", "wipe"],
    ["starwipe", "Star Wipe", "wipe"],
    ["boxwipe", "Box Wipe", "wipe"],
    ["blinds", "Venetian Blinds", "wipe"],
    ["lumawipe", "Luma Wipe", "wipe"],
    ["ripplewipe", "Ripple Wipe", "wipe"],
    ["barnopen", "Barn Doors Open", "wipe"],
    ["barnClose", "Barn Doors Close", "wipe"],
    ["slideleft", "Cover Right to Left", "slide"],
    ["slideright", "Cover Left to Right", "slide"],
    ["slideup", "Cover Up", "slide"],
    ["slidedown", "Cover Down", "slide"],
    ["pushleft", "Push Right to Left", "slide"],
    ["pushright", "Push Left to Right", "slide"],
    ["pushup", "Push Up", "slide"],
    ["pushdown", "Push Down", "slide"],
    ["squeeze", "Squeeze", "slide"],
    ["zoomin", "Zoom In", "zoom"],
    ["zoomout", "Zoom Out", "zoom"],
    ["crosszoom", "Cross Zoom", "zoom"],
    ["spin", "Spin", "digital"],
    ["pageturn", "Page Turn", "digital"],
    ["burn", "Film Burn", "digital"],
    ["matrix", "Matrix", "digital"],
    ["clock", "Clock Sweep", "digital"],
    ["whiteflash", "White Flash", "fade"],
    ["blackflash", "Black Flash", "fade"],
    ["hexdissolve", "Hexagon Dissolve", "basic"],
    ["blockdissolve", "Block Dissolve", "basic"],
    ["additivedissolve", "Additive Dissolve", "basic"],
    ["multiplydissolve", "Film Dissolve", "basic"],
    ["diagonaldown", "Diagonal Wipe Down", "wipe"],
    ["diagonalup", "Diagonal Wipe Up", "wipe"],
    ["curtain", "Curtain Wipe", "wipe"],
    ["pinwheel", "Pinwheel Wipe", "wipe"],
    ["zipperwipe", "Zipper Wipe", "wipe"],
    ["puzzlewipe", "Puzzle Wipe", "wipe"],
    ["sweepwipe", "Corner Sweep", "wipe"],
    ["fliphorizontal", "Flip Horizontal", "slide"],
    ["flipvertical", "Flip Vertical", "slide"],
    ["swing", "Swing Door", "slide"],
    ["whippan", "Whip Pan", "slide"],
    ["zoomtwist", "Zoom Twist", "zoom"],
    ["radialbloom", "Radial Bloom", "zoom"],
    ["glass", "Shattered Glass", "digital"],
    ["stripslide", "Strip Slide", "digital"],
    ["glitchcut", "Glitch Cut", "digital"],
    ["screendissolve", "Screen Dissolve", "basic"],
    ["overlaydissolve", "Overlay Dissolve", "basic"],
    ["darkendissolve", "Darken Dissolve", "basic"],
    ["lightendissolve", "Lighten Dissolve", "basic"],
    ["colorburndissolve", "Colour Burn Dissolve", "basic"],
    ["colordodgedissolve", "Colour Dodge Dissolve", "basic"],
    ["hardlightdissolve", "Hard Light Dissolve", "basic"],
    ["softlightdissolve", "Soft Light Dissolve", "basic"],
    ["differencedissolve", "Difference Dissolve", "basic"],
    ["exclusiondissolve", "Exclusion Dissolve", "basic"],
    ["huedissolve", "Hue Dissolve", "basic"],
    ["saturationdissolve", "Saturation Dissolve", "basic"],
    ["colordissolve", "Colour Dissolve", "basic"],
    ["luminositydissolve", "Luminosity Dissolve", "basic"],
    ["ditherdissolve", "Ordered Dither Dissolve", "basic"],
    ["halftonedissolve", "Halftone Dissolve", "basic"],
    ["linedissolve", "Line Dissolve", "basic"],
    ["vlinedissolve", "Vertical Line Dissolve", "basic"],
    ["diaglinedissolve", "Diagonal Line Dissolve", "basic"],
    ["crosshatchdissolve", "Crosshatch Dissolve", "basic"],
    ["dotdissolve", "Dot Dissolve", "basic"],
    ["scanlinedissolve", "Scanline Dissolve", "basic"],
    ["dominoeffect", "Domino Dissolve", "basic"],
    ["gravitydissolve", "Gravity Dissolve", "basic"],
    ["vacuumdissolve", "Vacuum Dissolve", "basic"],
    ["flyindissolve", "Fly In Dissolve", "basic"],
    ["flipcells", "Flip Cells", "basic"],
    ["zoomcells", "Zoom Cells", "basic"],
    ["posterizedissolve", "Posterize Dissolve", "basic"],
    ["kaleidoscope", "Kaleidoscope Dissolve", "basic"],
    ["bokehdissolve", "Bokeh Dissolve", "basic"],
    ["particledissolve", "Particle Dissolve", "basic"],
    ["trianglewipe", "Triangle Wipe", "wipe"],
    ["pentagonwipe", "Pentagon Wipe", "wipe"],
    ["hexagonwipe", "Hexagon Wipe", "wipe"],
    ["heptagonwipe", "Heptagon Wipe", "wipe"],
    ["octagonwipe", "Octagon Wipe", "wipe"],
    ["decagonwipe", "Decagon Wipe", "wipe"],
    ["burstwipe", "Burst Wipe", "wipe"],
    ["sunburstwipe", "Sunburst Wipe", "wipe"],
    ["heartwipe", "Heart Wipe", "wipe"],
    ["arrowwipe", "Arrow Wipe", "wipe"],
    ["keyholewipe", "Keyhole Wipe", "wipe"],
    ["crosswipe", "Cross Wipe", "wipe"],
    ["hourglasswipe", "Hourglass Wipe", "wipe"],
    ["spiralwipe", "Spiral Wipe", "wipe"],
    ["ringwipe", "Soft Iris Wipe", "wipe"],
    ["radialblinds", "Radial Blinds", "wipe"],
    ["splitwipe", "Split Wipe", "wipe"],
    ["gridwipe", "Grid Grow Wipe", "wipe"],
    ["vblinds", "Vertical Blinds", "wipe"],
    ["waveblinds", "Wave Blinds", "wipe"],
    ["cornerwipeNE", "Corner Sweep NE", "wipe"],
    ["cornerwipeSE", "Corner Sweep SE", "wipe"],
    ["cornerwipeSW", "Corner Sweep SW", "wipe"],
    ["revealleft", "Reveal Left", "slide"],
    ["revealright", "Reveal Right", "slide"],
    ["revealup", "Reveal Up", "slide"],
    ["revealdown", "Reveal Down", "slide"],
    ["slidediagUL", "Cover from Bottom-Right", "slide"],
    ["slidediagUR", "Cover from Bottom-Left", "slide"],
    ["slidediagDL", "Cover from Top-Right", "slide"],
    ["slidediagDR", "Cover from Top-Left", "slide"],
    ["pushdiagUL", "Push Diagonal NE", "slide"],
    ["pushdiagUR", "Push Diagonal NW", "slide"],
    ["pushdiagDL", "Push Diagonal SE", "slide"],
    ["pushdiagDR", "Push Diagonal SW", "slide"],
    ["squeezeV", "Vertical Squeeze", "slide"],
    ["rollleft", "Roll Left", "slide"],
    ["rollright", "Roll Right", "slide"],
    ["rollup", "Roll Up", "slide"],
    ["rolldown", "Roll Down", "slide"],
    ["barnvertical", "Barn Doors Vertical", "slide"],
    ["curtainV", "Curtain Wipe Vertical", "slide"],
    ["turnleft", "Cube Turn Left", "slide"],
    ["turnright", "Cube Turn Right", "slide"],
    ["turnup", "Cube Turn Up", "slide"],
    ["turndown", "Cube Turn Down", "slide"],
    ["foldover", "Fold Over", "slide"],
    ["zoomblurdissolve", "Zoom Blur Dissolve", "zoom"],
    ["punchzoom", "Punch Zoom", "zoom"],
    ["divezoom", "Dive Zoom", "zoom"],
    ["zoomrotate", "Zoom Rotate", "zoom"],
    ["explodezoom", "Explode Zoom", "zoom"],
    ["implodezoom", "Implode Zoom", "zoom"],
    ["iriszoom", "Iris Zoom", "zoom"],
    ["whipzoom", "Whip Zoom", "zoom"],
    ["vhscut", "VHS Cut", "digital"],
    ["datamosh", "Datamosh", "digital"],
    ["crtpoweron", "CRT Power On", "digital"],
    ["liquidwipe", "Liquid Wipe", "digital"],
    ["tunnelwipe", "Tunnel Wipe", "digital"],
    ["spotlightwipe", "Spotlight Wipe", "digital"],
    ["prismcut", "Prism Cut", "digital"],
    ["inkspill", "Ink Spill", "digital"],
    ["waterripple", "Water Ripple", "digital"],
    ["neoncut", "Neon Cut", "digital"],
    ["sketchcut", "Sketch Cut", "digital"],
    ["fracturecut", "Fracture Cut", "digital"],
    ["lightleak", "Light Leak", "digital"],
    ["filmstrip", "Film Strip", "digital"],
    ["glitchblinds", "Glitch Blinds", "digital"],
    ["matrixrain", "Matrix Rain", "digital"],
    ["mirrorwipe", "Mirror Wipe", "digital"],
    ["heartbeat", "Heartbeat", "digital"],
    ["flashcolor", "Colour Flash", "fade"],
    ["flashstrobe", "Strobe Flash", "fade"],
    // Native FFmpeg xfade options not represented by the existing aliases.
    ["circlecrop", "Circle Crop", "shape"],
    ["circleclose", "Iris Close", "shape"],
    ["distance", "Distance Zoom", "zoom"],
    ["smoothright", "Smooth Wipe Right", "wipe"],
    ["smoothup", "Smooth Wipe Up", "wipe"],
    ["smoothdown", "Smooth Wipe Down", "wipe"],
    ["vertclose", "Vertical Close", "wipe"],
    ["hrslice", "Horizontal Slice", "slice"],
    ["vdslice", "Vertical Down Slice", "slice"],
    ["wipetl", "Corner Wipe Top Left", "diagonal"],
    ["wipetr", "Corner Wipe Top Right", "diagonal"],
    ["wipebl", "Corner Wipe Bottom Left", "diagonal"],
    ["wipebr", "Corner Wipe Bottom Right", "diagonal"],
    // Kadro Transitions (separated into Kadro tab)
    ["kadro_tr_dissolve", "Dissolve", "kadro"],
    ["kadro_tr_fadeBlack", "Fade Black", "kadro"],
    ["kadro_tr_fadeWhite", "Fade White", "kadro"],
    ["kadro_tr_wipeRight", "Wipe Right", "kadro"],
    ["kadro_tr_wipeLeft", "Wipe Left", "kadro"],
    ["kadro_tr_wipeDown", "Wipe Down", "kadro"],
    ["kadro_tr_wipeUp", "Wipe Up", "kadro"],
    ["kadro_tr_wipeDiagonal", "Wipe Diagonal", "kadro"],
    ["kadro_tr_slideLeft", "Slide Left", "kadro"],
    ["kadro_tr_slideRight", "Slide Right", "kadro"],
    ["kadro_tr_slideUp", "Slide Up", "kadro"],
    ["kadro_tr_slideDown", "Slide Down", "kadro"],
    ["kadro_tr_pushLeft", "Push Left", "kadro"],
    ["kadro_tr_pushRight", "Push Right", "kadro"],
    ["kadro_tr_pushUp", "Push Up", "kadro"],
    ["kadro_tr_pushDown", "Push Down", "kadro"],
    ["kadro_tr_zoomIn", "Zoom In", "kadro"],
    ["kadro_tr_zoomOut", "Zoom Out", "kadro"],
    ["kadro_tr_iris", "Iris", "kadro"],
    ["kadro_tr_clock", "Clock", "kadro"],
    ["kadro_tr_blur", "Blur", "kadro"],
    ["kadro_tr_spin", "Spin", "kadro"],
    ["cc_crossfade", "Cross Fade", "basic"],
    ["cc_zoomfade", "Zoom Fade", "basic"],
    ["cc_spinzoom", "Spin Zoom", "basic"],
    ["cc_blurfade", "Blur Fade", "basic"],
    ["cc_blursweep", "Blur Sweep", "basic"],
    ["cc_circle", "Circle", "basic"],
    ["cc_checkerboard", "Checkerboard", "basic"],
    ["cc_slideleft", "Slide Left", "basic"],
    ["cc_whipblur", "Whip Blur", "basic"],
    ["cc_split", "Split", "basic"],
    ["cc_flip", "Flip", "basic"],
    ["cc_mix", "Mix", "basic"],
    ["cc_left", "Left", "basic"],
    ["cc_right", "Right", "basic"],
    ["cc_up", "Up", "basic"],
    ["cc_down", "Down", "basic"],
    ["cc_open", "Open", "basic"],
    ["cc_clockwipe", "Clock wipe", "wipe"],
    ["cc_zoomswipe", "Zoom Swipe", "basic"],
    ["cc_fadeaway", "Fade Away", "basic"],
    ["cc_wipeleft", "Wipe Left", "wipe"],
    ["cc_pagecurl", "Page Curl", "basic"],
    ["cc_n3dflip", "3D Flip", "basic"],
    ["cc_zoomtransition", "Zoom Transition", "basic"],
    ["cc_zoommorph", "Zoom Morph", "basic"],
    ["cc_spinblur", "Spin Blur", "basic"],
    ["cc_circledissolve", "Circle Dissolve", "basic"],
  ].map(([id, label, group]) => ({ id, label, group, source: group === "kadro" ? "kadro" : "openscene", swatch: TRANSITION_TONES[group] || TRANSITION_TONES.zoom }));
  const TRANSITION_IDS = new Set(TRANSITIONS.map((item) => item.id));
  const TEXT_ANIMATIONS = ["none", "fade", "rise", "pop", "slide", "typewriter", "blur", "bounce", "spin", "pulse", "wipe", "shake", "zoom"];
  const TEXT_PRESETS = [
    { id: "title", label: "Title" }, { id: "caption", label: "Caption" }, { id: "lower", label: "Lower Third" }, { id: "badge", label: "Badge" },
    { id: "quote", label: "Quote" }, { id: "chapter", label: "Chapter" }, { id: "neon", label: "Neon" }, { id: "glitch", label: "Glitch" }, { id: "timestamp", label: "Timestamp" }, { id: "minimal", label: "Minimal" },
  ];
  const AUDIO_EFFECTS = [
    { id: "none", label: "Clean" },
    { id: "volume", label: "Volume" },
    { id: "audiofade", label: "Audio Fade" },
    { id: "audiogain", label: "Audio Boost / Cut" },
    { id: "audiopulse", label: "Tremolo" },
    { id: "audiopan", label: "Stereo Pan" },
    { id: "audioramp", label: "Volume Ramp" },
    { id: "audioswell", label: "Swell" },
    { id: "audiogate", label: "Stutter Gate" },
    { id: "audioduck", label: "Pumping Duck" },
    { id: "audioenvelope", label: "Level Envelope" },
    { id: "audiopingpong", label: "Auto Pan" },
    { id: "audiomono", label: "Mono Fold" },
    { id: "audiotrim", label: "Level Window" },
  ];
  const GENERATORS = [
    { id: "gen_bars", label: "SMPTE Bars" }, { id: "gen_test", label: "Test Pattern" },
    { id: "gen_gradient_mint", label: "Mint Gradient" }, { id: "gen_gradient_sunset", label: "Sunset Gradient" },
    { id: "gen_noise", label: "Film Noise" }, { id: "gen_checker", label: "Checkerboard" },
    { id: "gen_solid_black", label: "Solid Black" }, { id: "gen_solid_white", label: "Solid White" },
  ];
  const AUDIO_EFFECT_IDS = new Set(AUDIO_EFFECTS.map((item) => item.id));
  const AUDIO_TOOLS = [
    { id: "fade", label: "Fade In / Out" }, { id: "voice", label: "Voice Balance" }, { id: "bass", label: "Bass Boost" }, { id: "treble", label: "Treble Lift" },
    { id: "radio", label: "Radio Voice" }, { id: "echo", label: "Echo" }, { id: "reverb", label: "Reverb" }, { id: "compress", label: "Compress" },
    { id: "normalize", label: "Normalize" }, { id: "mute", label: "Mute Clip" }, { id: "restore", label: "Restore" },
  ];
  let PX_PER_SECOND = 26;
  // A dropped effect/filter lands as a fixed-size rectangle segment at the
  // drop point (edge-resizable), never stretched to the clip end.
  const DROP_FX_SECONDS = 3;
  let snapEnabled = true;
  let cutClipboard = null;
  let previewTestEffect = "";
  const STORAGE_KEY = "capri-cut-project-v1";
  const PROJECT_INDEX_KEY = "capri-cut-projects-v1";
  const LAYOUT_STORAGE_KEY = "capri-cut-panel-layout-v1";
  const EFFECT_DRAG_TYPE = "application/x-capri-effect";
  const TRANSITION_DRAG_TYPE = "application/x-capri-transition";
  const LOOK_COLORS = ["#70f5c1", "#63d9ff", "#ff4d87", "#ffc56e", "#c5b7ff", "#ff985c"];
  const EFFECT_SETTING_DEFAULTS = { scale: 1, x: 0, y: 0, rotation: 0, opacity: 1, motion: 0, speed: 1, start: 0, duration: 0 };
  const EFFECT_SETTING_PROPS = new Set(["effectScale", "effectX", "effectY", "effectRotation", "effectOpacity", "effectMotion", "effectSpeed", "effectStart", "effectDuration"]);
  const BACKGROUND_PROPS = { backgroundMode: "mode", backgroundColor: "color", backgroundBlur: "blur", backgroundDim: "dim", backgroundZoom: "zoom", backgroundDrift: "drift", backgroundSpeed: "speed" };
  const BACKGROUND_DEFAULTS = { mode: "blur", color: "#05070a", blur: 18, dim: 0.22, zoom: 1.08, drift: 0.06, speed: 0.7 };

  const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const clamp = (value, lo, hi, fallback = lo) => Math.min(hi, Math.max(lo, num(value, fallback)));
  const formatTime = (seconds) => {
    const total = Math.max(0, num(seconds));
    const m = Math.floor(total / 60);
    const s = Math.floor(total % 60);
    const tenth = Math.floor((total % 1) * 10);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${tenth}`;
  };
  const clone = (value) => JSON.parse(JSON.stringify(value));

  function normalizeEffectSettings(clip) {
    const total = Math.max(0.1, clipDuration(clip));
    const raw = { ...EFFECT_SETTING_DEFAULTS, ...(clip.effectSettings || {}) };
    const start = clamp(raw.start, 0, Math.max(0, total - 0.1), 0);
    const available = Math.max(0.1, total - start);
    return {
      scale: clamp(raw.scale, 0.25, 3, 1),
      x: clamp(raw.x, -0.5, 0.5, 0),
      y: clamp(raw.y, -0.5, 0.5, 0),
      rotation: clamp(raw.rotation, -180, 180, 0),
      opacity: clamp(raw.opacity, 0, 1, 1),
      motion: clamp(raw.motion, 0, 1, 0),
      speed: clamp(raw.speed, 0.1, 4, 1),
      start,
      duration: clamp(raw.duration, 0.1, available, available),
    };
  }

  function normalizeDetachedLook(look) {
    const duration = clamp(look.duration ?? look.effectSettings?.duration, 0.1, 3600, 5);
    const settings = normalizeEffectSettings({ ...look, duration });
    return {
      ...look,
      id: String(look.id || uid("look")),
      effect: EFFECT_IDS.has(look.effect) ? look.effect : "none",
      effectAmount: clamp(look.effectAmount, 0, 1, 1),
      effectSettings: { ...settings, start: 0 },
      brightness: clamp(look.brightness, -0.5, 0.5, 0),
      contrast: clamp(look.contrast, 0.5, 2, 1),
      saturation: clamp(look.saturation, 0, 3, 1),
      start: clamp(look.start, 0, 36000, 0),
      duration: settings.duration,
    };
  }

  function normalizeBackground(value) {
    const raw = { ...BACKGROUND_DEFAULTS, ...(value || {}) };
    return {
      mode: ["blur", "solid", "mirror"].includes(raw.mode) ? raw.mode : "blur",
      color: /^#[0-9a-f]{6}$/i.test(String(raw.color)) ? String(raw.color) : BACKGROUND_DEFAULTS.color,
      blur: clamp(raw.blur, 0, 40, 18),
      dim: clamp(raw.dim, 0, 0.85, 0.22),
      zoom: clamp(raw.zoom, 1, 2, 1.08),
      drift: clamp(raw.drift, 0, 0.3, 0.06),
      speed: clamp(raw.speed, 0.1, 4, 0.7),
    };
  }

  const state = {
    project: null,
    projectId: "",
    projectPersisted: false,
    assets: [],
    selected: null,
    history: [],
    future: [],
    editBefore: null,
    playhead: 0,
    previewUrl: "",
    previewToken: 0,
    previewTimer: 0,
    previewRunning: false,
    previewPending: false,
    exportFormat: "mp4",
    exportResult: null,
    outputDir: "",
    suggestions: [],
    analysing: false,
    lookClipId: "",
    lookId: "",
  };

  function freshProject() {
    const now = new Date().toISOString();
    return { version: 1, id: uid("project"), name: "Untitled edit", width: 1280, height: 720, ratio: "16:9", clips: [], texts: [], detachedLooks: [], videoTracks: 1, trackStates: {}, background: clone(BACKGROUND_DEFAULTS), createdAt: now, updatedAt: now };
  }

  function snapshot() { return clone(state.project); }
  // ---- Multi-track model ----
  // Track 0 is the main (V1) ripple track: clips placed sequentially, all
  // existing transition/xfade semantics unchanged. Tracks 1..7 (V2..V8) are
  // overlay tracks: clips carry an explicit timeline `start` and composite
  // over the main track in preview and export without rippling anything.
  function clipTrack(clip) {
    const t = Math.floor(num(clip?.track, 0));
    return Number.isFinite(t) && t > 0 && t <= 7 ? t : 0;
  }
  function trackState(track) {
    const all = state.project.trackStates && typeof state.project.trackStates === "object" ? state.project.trackStates : {};
    const s = all[String(track)] || {};
    return { hidden: !!s.hidden, locked: !!s.locked, muted: !!s.muted };
  }
  function isTrackLocked(clip) { return clipTrack(clip) > 0 && trackState(clipTrack(clip)).locked; }
  function mainClips() { return state.project.clips.filter((c) => c.kind !== "audio" && clipTrack(c) === 0); }
  function allVisuals() { return state.project.clips.filter((c) => c.kind !== "audio"); }
  function overlayClips(track) {
    return state.project.clips.filter((c) => c.kind !== "audio" && clipTrack(c) === track)
      .sort((a, b) => num(a.start) - num(b.start));
  }
  function overlayAt(track, time) {
    return overlayClips(track).find((c) => time >= num(c.start) && time < num(c.start) + clipDuration(c)) || null;
  }
  function videoTrackCount() {
    let m = 1;
    for (const c of state.project.clips) if (c.kind !== "audio") m = Math.max(m, clipTrack(c) + 1);
    return Math.max(m, clamp(Math.floor(num(state.project.videoTracks, 1)), 1, 8, 1));
  }
  function clipBaseStart(clip) {
    if (clipTrack(clip) > 0) return num(clip.start);
    const i = mainClips().indexOf(clip);
    return i >= 0 ? visualStart(i) : num(clip.start);
  }
  function resolveTrackOverlaps(track) {
    const sorted = overlayClips(track);
    let cursor = 0;
    for (const c of sorted) {
      if (num(c.start) < cursor) c.start = Number(cursor.toFixed(2));
      cursor = num(c.start) + clipDuration(c) + 0.05;
    }
  }
  function moveClipToTrack(clip, track, atTime = null) {
    if (!clip || clip.kind === "audio") return false;
    track = clamp(Math.floor(num(track, 0)), 0, 7);
    const from = clipTrack(clip);
    if (track === from && atTime == null) return true;
    commit(() => {
      if (track > 0) {
        const fallback = from > 0 ? num(clip.start) : visualStart(mainClips().indexOf(clip));
        clip.track = track;
        clip.start = Number(clamp(atTime ?? fallback, 0, 359999, 0).toFixed(2));
      } else {
        const t = atTime ?? (from > 0 ? num(clip.start) : null);
        clip.track = 0;
        delete clip.start;
        const arr = state.project.clips;
        const at = arr.indexOf(clip);
        if (at >= 0) {
          arr.splice(at, 1);
          const mains = mainClips();
          let insertAt = arr.length;
          if (t != null) {
            for (let i = 0; i < mains.length; i += 1) {
              if (visualStart(i) >= t) { insertAt = arr.indexOf(mains[i]); break; }
            }
          }
          if (insertAt < 0) insertAt = arr.length;
          arr.splice(insertAt, 0, clip);
        }
      }
      if (from > 0) resolveTrackOverlaps(from);
      if (track > 0) resolveTrackOverlaps(track);
      state.selected = { kind: "clip", id: clip.id };
    });
    return true;
  }
  function addVideoTrack() {
    if (videoTrackCount() >= 8) return;
    commit(() => {
      state.project.videoTracks = Math.min(8, videoTrackCount() + 1);
    });
    renderTimeline();
  }
  function trackButtonsHtml(item) {
    const count = videoTrackCount();
    const cur = clipTrack(item);
    let out = "";
    for (let n = 0; n < count; n += 1) {
      out += '<button type="button" class="cut-mini' + (n === cur ? " accent" : " quiet") + '" data-track-set="' + n + '" title="Move clip to track ' + (n === 0 ? "MAIN V1" : "V" + (n + 1)) + '">' + (n === 0 ? "MAIN V1" : "V" + (n + 1)) + "</button>";
    }
    if (count < 8) out += '<button type="button" class="cut-mini quiet" data-track-add="1" title="Add a new video track above the main track">+ TRACK</button>';
    return out;
  }
  function visualClips() { return mainClips(); }
  function audioClips() { return state.project.clips.filter((c) => c.kind === "audio"); }
  function detachedLooks() { return Array.isArray(state.project?.detachedLooks) ? state.project.detachedLooks : []; }
  function clipDuration(clip) { return Math.max(0.1, num(clip.duration, 5) / clamp(clip.speed, 0.25, 4, 1)); }
  function transitionDuration(clip) {
    if (!clip?.transition?.style || clip.transition.style === "cut") return 0;
    return clamp(clip.transition.duration, 0.05, 1.5, 0.45);
  }
  function transitionBounds(clip, outgoingDuration, incomingDuration) {
    const requested = transitionDuration(clip);
    if (!requested) return { duration: 0, start: 0, maxDuration: 0 };
    const maxDuration = Math.max(0.05, Math.min(1.5, outgoingDuration * 0.45, incomingDuration * 0.45));
    const duration = clamp(requested, 0.05, maxDuration, 0.05);
    const start = clamp(clip.transition?.start ?? -duration, -duration, -0.05, -duration);
    return { duration, start, maxDuration };
  }
  function clipTransitionBounds(clip) {
    const visuals = visualClips();
    const index = visuals.indexOf(clip);
    if (index < 0 || index >= visuals.length - 1) {
      const duration = transitionDuration(clip);
      return { duration, start: duration ? clamp(clip.transition?.start ?? -duration, -duration, -0.05, -duration) : 0, maxDuration: duration ? 1.5 : 0 };
    }
    return transitionBounds(clip, clipDuration(clip), clipDuration(visuals[index + 1]));
  }
  function visualLayout() {
    const visuals = visualClips();
    const starts = [];
    let duration = 0;
    for (let i = 0; i < visuals.length; i += 1) {
      const clip = visuals[i];
      if (i > 0) {
        const prev = visuals[i - 1];
        const style = String(prev.transition?.style || "cut").toLowerCase();
        const join = style === "cut" || !TRANSITION_IDS.has(style)
          ? 0
          : -transitionBounds(prev, clipDuration(prev), clipDuration(clip)).start;
        duration -= join;
      }
      starts.push(duration);
      duration += clipDuration(clip);
    }
    return { visuals, starts, duration };
  }
  function projectDuration() {
    const visual = visualLayout().duration;
    const overlays = state.project.clips.filter((c) => clipTrack(c) > 0)
      .reduce((end, c) => Math.max(end, num(c.start) + clipDuration(c)), 0);
    const audio = audioClips().reduce((end, c) => Math.max(end, num(c.start) + clipDuration(c)), 0);
    const looks = detachedLooks().reduce((end, look) => Math.max(end, num(look.start) + num(look.duration, 5)), 0);
    return Math.max(0, visual, overlays, audio, looks);
  }
  function visualStart(index) {
    const starts = visualLayout().starts;
    return Number.isFinite(starts[index]) ? starts[index] : 0;
  }
  function findItem(id, kind = state.selected?.kind) {
    if (kind === "text") return state.project.texts.find((t) => t.id === id);
    if (kind === "look") return detachedLooks().find((look) => look.id === id);
    return state.project.clips.find((c) => c.id === id);
  }
  function selectedItem() { return state.selected ? findItem(state.selected.id, state.selected.kind) : null; }

  function readStored(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
  }

  function projectStorageKey(id) { return `${STORAGE_KEY}:${id}`; }

  function normalizeProject(saved, id = "") {
    if (saved?.version !== 1 || !Array.isArray(saved.clips) || !Array.isArray(saved.texts)) return null;
    const project = { ...saved, id: String(saved.id || id || uid("project")) };
    project.name = String(project.name || "Untitled edit").slice(0, 80);
    project.width = clamp(project.width || 1280, 320, 3840, 1280);
    project.height = clamp(project.height || 720, 180, 2160, 720);
    project.ratio = Object.entries(RATIOS).find(([, dims]) => dims[0] === project.width && dims[1] === project.height)?.[0] || "CUSTOM";
    project.videoTracks = clamp(Math.floor(num(project.videoTracks, 1)), 1, 8, 1);
    if (!project.trackStates || typeof project.trackStates !== "object" || Array.isArray(project.trackStates)) project.trackStates = {};
    for (const key of Object.keys(project.trackStates)) {
      const s = project.trackStates[key] && typeof project.trackStates[key] === "object" ? project.trackStates[key] : {};
      project.trackStates[key] = { hidden: !!s.hidden, locked: !!s.locked, muted: !!s.muted };
    }
    project.clips = project.clips.filter((clip) => clip && typeof clip === "object" && !Array.isArray(clip));
    project.texts = project.texts.filter((text) => text && typeof text === "object" && !Array.isArray(text));
    project.clips.forEach((clip) => {
      clip.reverse = Boolean(clip.reverse);
      clip.track = clip.kind === "audio" ? 0 : clamp(Math.floor(num(clip.track, 0)), 0, 7);
      if (clip.track > 0) clip.start = clamp(clip.start, 0, 359999, 0);
      clip.effect = EFFECT_IDS.has(clip.effect) ? clip.effect : "none";
      clip.effectAmount = clamp(clip.effectAmount, 0, 1, 1);
      clip.effectSettings = normalizeEffectSettings(clip);
      // Canonical multi-instance lists: every stacked effect/filter and
      // every transition at every join survives save/load, duplicates
      // included. Legacy single-effect / single-transition clips migrate
      // to one instance. clip.effect and clip.transition stay as derived
      // mirrors for older code paths.
      if (clip.kind !== "audio") {
        normalizeEffectStack(clip);
        syncEffectMirror(clip);
        normalizeTransitionInstances(clip);
        syncTransitionMirror(clip);
      }
      clip.audioEffect = AUDIO_EFFECT_IDS.has(clip.audioEffect) ? clip.audioEffect : "none";
    });
    project.detachedLooks = (Array.isArray(project.detachedLooks) ? project.detachedLooks : [])
      .filter((look) => look && typeof look === "object" && !Array.isArray(look) && EFFECT_IDS.has(look.effect) && look.effect !== "none")
      .map(normalizeDetachedLook);
    project.background = normalizeBackground(project.background);
    return project;
  }

  function loadProject(id) {
    return normalizeProject(readStored(projectStorageKey(id)), id);
  }

  function projectIndex() {
    const saved = readStored(PROJECT_INDEX_KEY);
    const projects = Array.isArray(saved?.projects) ? saved.projects.filter((item) => item && typeof item.id === "string") : [];
    return { activeId: String(saved?.activeId || ""), projects };
  }

  function writeProjectIndex(index) {
    try { localStorage.setItem(PROJECT_INDEX_KEY, JSON.stringify(index)); } catch { /* private mode or quota */ }
  }

  function rememberProject() {
    if (!state.project || !state.projectId) return;
    const updatedAt = state.project.updatedAt || new Date().toISOString();
    state.project.updatedAt = updatedAt;
    const index = projectIndex();
    const meta = {
      id: state.projectId,
      name: state.project.name || "Untitled edit",
      ratio: state.project.ratio || "CUSTOM",
      duration: projectDuration(),
      clips: state.project.clips.length,
      updatedAt,
    };
    const at = index.projects.findIndex((item) => item.id === state.projectId);
    if (at >= 0) index.projects[at] = meta;
    else index.projects.push(meta);
    index.activeId = state.projectId;
    writeProjectIndex(index);
  }

  function assetsFromProject(project) {
    return project.clips.map((c) => ({
      id: c.assetId || uid("asset"), path: c.path, name: c.name, kind: c.kind, duration: c.duration,
      width: c.width, height: c.height, hasAudio: c.hasAudio, thumbnail: c.thumbnail || "",
    }));
  }

  function restore() {
    const index = projectIndex();
    let project = index.activeId ? loadProject(index.activeId) : null;
    if (!project) {
      const legacy = normalizeProject(readStored(STORAGE_KEY));
      if (legacy) {
        project = legacy;
        try { localStorage.setItem(projectStorageKey(project.id), JSON.stringify(project)); } catch { /* private mode or quota */ }
      }
    }
    const persisted = Boolean(project);
    if (!project) project = freshProject();
    state.project = project;
    state.projectId = project.id;
    state.projectPersisted = persisted;
    state.assets = assetsFromProject(project);
    if (persisted) {
      rememberProject();
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(project)); } catch { /* private mode or quota */ }
    }
  }

  function persist() {
    if (!state.project || !state.projectId || !state.projectPersisted) return;
    state.project.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(projectStorageKey(state.projectId), JSON.stringify(state.project));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.project));
    } catch { /* private mode or quota */ }
    rememberProject();
  }

  function clearPreview() {
    clearTimeout(state.previewTimer);
    state.previewTimer = 0;
    state.previewPending = false;
    state.previewToken += 1;
    stopLivePlayback();
    liveState.clipId = "";
    liveState.audioId = "";
    liveState.loadedUrl = "";
    const video = $("cutPreview");
    video.pause();
    delete video.dataset.liveSrc;
    video.removeAttribute("src");
    video.load();
    const img = $("cutPreviewImg");
    if (img) { img.classList.add("hidden"); img.removeAttribute("src"); }
    const audio = $("cutAudioPreview");
    if (audio) { audio.pause(); audio.removeAttribute("src"); audio.load(); }
    video.style.filter = "";
    video.style.transform = "";
    video.style.opacity = "";
    video.style.clipPath = "";
    if (img) { img.style.filter = "none"; img.style.transform = "none"; img.style.opacity = ""; img.style.clipPath = ""; }
    drawLiveFxOverlay();
    state.previewUrl = "";
    $("cutRenderState").classList.add("hidden");
  }

  function resetEditor(project, persisted = true) {
    clearPreview();
    state.project = project;
    state.projectId = project.id;
    state.projectPersisted = persisted;
    state.assets = assetsFromProject(project);
    state.selected = null;
    state.history = [];
    state.future = [];
    state.editBefore = null;
    state.playhead = 0;
    state.exportResult = null;
    state.suggestions = [];
    state.lookClipId = "";
    state.lookId = "";
    $("cutSuggestions").innerHTML = "";
  }

  function createProject() {
    persist();
    resetEditor(freshProject());
    persist();
    renderAll();
    closeProjectMenu();
    schedulePreview();
  }

  function openProject(id) {
    if (!id || (id === state.projectId && state.projectPersisted)) { closeProjectMenu(); return; }
    persist();
    const project = loadProject(id);
    if (!project) {
      $("cutAnalysisText").textContent = "That saved project could not be opened.";
      return;
    }
    resetEditor(project);
    persist();
    renderAll();
    closeProjectMenu();
    schedulePreview();
  }

  function pushHistory(before) {
    const value = before || snapshot();
    const current = JSON.stringify(value);
    if (JSON.stringify(state.history[state.history.length - 1]) === current) return;
    state.history.push(value);
    if (state.history.length > 60) state.history.shift();
    state.future = [];
  }

  function commit(mutate, before = null) {
    const prior = before || snapshot();
    mutate();
    pushHistory(prior);
    state.selected = state.selected && findItem(state.selected.id, state.selected.kind) ? state.selected : null;
    persist();
    renderAll();
    schedulePreview();
  }

  function undo() {
    if (!state.history.length) return;
    state.future.push(snapshot());
    state.project = state.history.pop();
    state.selected = null;
    state.playhead = Math.min(state.playhead, projectDuration());
    persist();
    renderAll();
    schedulePreview();
  }

  function redo() {
    if (!state.future.length) return;
    state.history.push(snapshot());
    state.project = state.future.pop();
    state.selected = null;
    persist();
    renderAll();
    schedulePreview();
  }

  function commitInspectorEdit(rerender = false) {
    if (!state.editBefore) return false;
    const before = state.editBefore;
    state.editBefore = null;
    if (JSON.stringify(before) === JSON.stringify(state.project)) return false;
    pushHistory(before);
    persist();
    schedulePreview();
    if (rerender) renderAll();
    return true;
  }

  let lastRenderAt = 0;
  let renderQueued = false;
  function renderClock() { return typeof performance !== "undefined" ? performance.now() : Date.now(); }
  function renderAll() {
    // Drags and batch edits can ask for a full timeline/media/inspector
    // rebuild many times a second; rebuilding per ask is what surfaced as
    // the window going "not responding" mid-gesture. Coalesce bursts to
    // one rebuild per frame — single asks still render immediately.
    if (renderClock() - lastRenderAt < 50 && typeof requestAnimationFrame === "function" && !renderQueued) {
      renderQueued = true;
      requestAnimationFrame(() => { renderQueued = false; renderAllNow(); });
      return;
    }
    renderAllNow();
  }
  function renderAllNow() {
    lastRenderAt = renderClock();
    $("cutProjectName").value = state.project.name || "Untitled edit";
    $("cutUndo").disabled = !state.history.length;
    $("cutRedo").disabled = !state.future.length;
    const ratioKey = state.project.ratio || "CUSTOM";
    $("cutRatioLabel").textContent = ratioKey;
    const activeDims = RATIOS[ratioKey] || [state.project.width || 1280, state.project.height || 720];
    const shapeEl = $("cutRatioShape");
    if (shapeEl) {
      const rw = activeDims[0] >= activeDims[1] ? 16 : Math.max(8, Math.round(16 * (activeDims[0] / activeDims[1])));
      const rh = activeDims[1] > activeDims[0] ? 16 : Math.max(8, Math.round(16 * (activeDims[1] / activeDims[0])));
      shapeEl.style.width = `${rw}px`;
      shapeEl.style.height = `${rh}px`;
    }
    renderRatioMenu();
    const selected = selectedItem();
    $("cutReverse").disabled = !selected || !["audio", "video"].includes(selected.kind);
    $("cutReverse").classList.toggle("active", Boolean(selected?.reverse));
    const revSvg = `<svg class="cut-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 3v5h5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    $("cutReverse").innerHTML = `${revSvg} ${selected?.reverse ? "Unreverse" : "Reverse"}`;
    renderMedia();
    renderTimeline();
    renderInspector();
    renderPlayhead();
    renderActiveLook();
    updatePresetSelection();
    updatePreviewEmpty();
    applyLivePreviewStyle();
    layoutPreviewStage();
    syncLivePreview();
  }

  // The preview stage is a pure layout box sized from the PROJECT canvas
  // ratio and the shell's current client size. It never depends on video
  // rendering or export state, so ratio changes, panel drags and window
  // resizes reflect immediately; the renderer only fills this box.
  function layoutPreviewStage() {
    const shell = document.querySelector(".cut-preview-shell");
    const stack = document.querySelector(".cut-preview-stack");
    if (!shell || !stack || !state.project || screen.classList.contains("hidden")) return;
    const cs = getComputedStyle(shell);
    const availW = Math.max(120, shell.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
    const availH = Math.max(90, shell.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0));
    const pw = Math.max(16, Number(state.project.width) || 1280);
    const ph = Math.max(16, Number(state.project.height) || 720);
    const scale = Math.min(availW / pw, availH / ph);
    stack.style.width = `${Math.max(80, Math.floor(pw * scale))}px`;
    stack.style.height = `${Math.max(80, Math.floor(ph * scale))}px`;
    const clip = visualAt(state.playhead);
    const video = $("cutPreview");
    if (video) video.style.objectFit = clip?.fit === "cover" ? "cover" : clip?.fit === "stretch" ? "fill" : "contain";
  }

  function renderMedia() {
    const list = $("cutMediaList");
    const query = ($("cutMediaSearch")?.value || "").trim().toLowerCase();
    const sortBy = $("cutMediaSort")?.value || "recent";
    let items = [...state.assets];
    if (query) items = items.filter((a) => String(a.name || "").toLowerCase().includes(query));
    if (sortBy === "name") items.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    else if (sortBy === "duration") items.sort((a, b) => num(b.duration) - num(a.duration));
    else if (sortBy === "type") items.sort((a, b) => String(a.kind || "").localeCompare(String(b.kind || "")));
    if (!items.length) {
      list.innerHTML = `<p class="cut-empty">${state.assets.length ? "No matching media." : "Your media bin is empty."}</p>`;
      return;
    }
    list.innerHTML = items.map((asset) => {
      const ext = String(asset.path).split(".").pop().slice(0, 4).toUpperCase();
      const meta = asset.kind === "audio" ? "AUDIO" : `${num(asset.width) || "—"}×${num(asset.height) || "—"} · ${formatTime(asset.duration)}`;
      const thumb = asset.thumbnail ? `<img class="cut-media-thumb" src="${esc(asset.thumbnail)}" alt="" />` : `<div class="cut-media-thumb" aria-hidden="true">${esc(ext)}</div>`;
      return `<div class="cut-media-item" data-asset-id="${esc(asset.id)}">${thumb}<div class="cut-media-info"><span class="cut-media-name">${esc(asset.name)}</span><span class="cut-media-meta">${esc(meta)}</span></div><button class="cut-media-add cut-mini" type="button" data-add-asset="${esc(asset.id)}" title="Add to timeline">+</button><button class="cut-media-del cut-mini quiet" type="button" data-remove-asset="${esc(asset.id)}" title="Remove from media bin" aria-label="Remove media">&times;</button></div>`;
    }).join("");
  }

  const FAV_KEY = "capri-cut-favs-v1";
  const readFavs = () => new Set(readStored(FAV_KEY) || []);
  const writeFavs = (set) => { try { localStorage.setItem(FAV_KEY, JSON.stringify([...set])); } catch { /* quota */ } };
  const inferCategory = (item) => {
    if (item.category) return item.category;
    const id = item.id || "";
    if (/blur|dream|soft|sharp|unsharp|glow|deband|halation/.test(id)) return "blur";
    if (/glitch|pixel|poster|sketch|scanlines|vhs|chroma|silhouette|thermal|nightvision|invert|solarize|mirror|fisheye|barrel|emboss|edge|halftone|crt|border|noise/.test(id)) return "stylize";
    return "color";
  };
  const inferTransCat = (item) => {
    const g = item.group || "basic";
    if (g === "basic" || g === "fade") return "basic";
    if (g === "wipe" || g === "diagonal" || g === "slice" || g === "wind") return "wipe";
    if (g === "slide") return "slide";
    return "zoom";
  };
  function filterPresetPane(pane) {
    if (!pane) return;
    const query = (pane.querySelector("[data-preset-search]")?.value || "").trim().toLowerCase();
    const cat = pane.querySelector(".cut-cat-pill.active")?.dataset.cat || "all";
    const favs = readFavs();
    pane.querySelectorAll("[data-preset-card]").forEach((el) => {
      const id = el.dataset.effect || el.dataset.filter || el.dataset.transition || "";
      const src = el.dataset.source || "openscene";
      const matchText = el.dataset.search.toLowerCase().includes(query);
      const matchCat = cat === "kadro"
        ? src === "kadro"
        : cat === "fav"
          ? favs.has(id)
          : cat === "all"
            ? src !== "kadro"
            : (src !== "kadro" && el.dataset.cat === cat);
      el.hidden = !(matchText && matchCat);
    });
  }

  function renderPresetLibraries() {
    const favs = readFavs();
    const card = (item, attribute) => {
      const draggable = attribute === "effect" || attribute === "filter" || attribute === "transition";
      const hint = attribute === "transition" ? "Drag onto the preview or a timeline join" : "Drag onto the preview or a timeline clip";
      const cat = attribute === "transition" ? inferTransCat(item) : inferCategory(item);
      const src = item.source || (String(item.id).startsWith("kadro_") ? "kadro" : "openscene");
      const isFav = favs.has(item.id);
      return `<button class="cut-preset cut-look" type="button" data-${attribute}="${esc(item.id)}" data-cat="${esc(cat)}" data-source="${esc(src)}" data-preset-card data-search="${esc(item.label)}" style="--swatch:${item.swatch}"${draggable ? ` draggable="true" title="${hint}"` : ""}><i></i><span>${esc(item.label)}</span><span class="cut-fav-star${isFav ? " on" : ""}" data-fav-id="${esc(item.id)}" role="button" tabindex="0" title="Favorite" aria-label="Favorite ${esc(item.label)}">★</span></button>`;
    };
    $("cutEffectsGrid").innerHTML = EFFECTS.map((item) => card(item, "effect")).join("");
    $("cutFiltersGrid").innerHTML = FILTERS.map((item) => card(item, "filter")).join("");
    $("cutTransitionsGrid").innerHTML = TRANSITIONS.map((item) => card(item, "transition")).join("");
    document.querySelectorAll("[data-cat-bar]").forEach((bar) => filterPresetPane(bar.closest(".cut-tool-pane")));
    if ($("cutGeneratorGrid")) {
      $("cutGeneratorGrid").innerHTML = GENERATORS.map((item) => `<button class="cut-preset" type="button" data-generator="${esc(item.id)}">${esc(item.label.toUpperCase())}</button>`).join("");
    }
    $("cutTextPresetGrid").innerHTML = TEXT_PRESETS.map((item) => `<button class="cut-preset" type="button" data-text-preset="${esc(item.id)}">${esc(item.label.toUpperCase())}</button>`).join("");
    $("cutAudioToolGrid").innerHTML = AUDIO_TOOLS.map((item) => `<button class="cut-preset" type="button" data-audio-tool="${esc(item.id)}">${esc(item.label.toUpperCase())}</button>`).join("");
    document.querySelectorAll("[data-preset-search]").forEach((input) => {
      input.addEventListener("input", () => filterPresetPane(input.closest(".cut-tool-pane")));
    });
    document.querySelectorAll("[data-cat-bar]").forEach((bar) => {
      bar.addEventListener("click", (event) => {
        const pill = event.target.closest("[data-cat]");
        if (!pill) return;
        bar.querySelectorAll("[data-cat]").forEach((p) => p.classList.toggle("active", p === pill));
        filterPresetPane(bar.closest(".cut-tool-pane"));
      });
    });
  }

  function updatePresetSelection() {
    const item = selectedItem();
    document.querySelectorAll("[data-effect], [data-filter]").forEach((button) => {
      const id = button.dataset.effect || button.dataset.filter;
      const active = Boolean(item && ["video", "image"].includes(item.kind) && normalizeEffectStack(item).some((e) => e.enabled !== false && e.id === id));
      button.classList.toggle("active", active);
    });
    document.querySelectorAll("[data-transition]").forEach((button) => {
      const active = Boolean(item && ["video", "image"].includes(item.kind) && normalizeTransitionInstances(item).some((t) => t.enabled !== false && t.id === button.dataset.transition));
      button.classList.toggle("active", active);
    });
    document.querySelectorAll("[data-text-style]").forEach((button) => {
      const style = button.dataset.textStyle;
      const active = style === "bold" ? item?.bold : style === "italic" ? item?.italic : style === "shadow" ? num(item?.shadow) > 0 : style === "neon" ? num(item?.shadow) >= 6 : style === "outline" ? num(item?.outline) >= 4 : style === "nobg" ? num(item?.backgroundAlpha) === 0 : false;
      button.classList.toggle("active", Boolean(item && state.selected.kind === "text" && active));
    });
  }

  // ---- Overlay track lanes (V2..Vn) + lane header controls ----
  const LANE_SVG = {
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  };
  function laneBtn(act, trackKey, on, title, svg) {
    return '<button type="button" class="lane-btn' + (on ? " on" : "") + '" data-lane-btn="' + act + '" data-lane-track="' + trackKey + '" title="' + title + '" aria-label="' + title + '">' + svg + "</button>";
  }
  function positionLaneLabels() {
    const inner = $("cutTimelineInner");
    if (!inner) return;
    let y = 26;
    for (const child of inner.children) {
      if (child.id === "cutRuler") { y = 26; continue; }
      if (!child.classList.contains("cut-track")) continue;
      const label = child.previousElementSibling;
      if (label && label.classList.contains("cut-track-label")) label.style.top = y + "px";
      y += child.id === "cutLookTrack" ? 30 : 48;
    }
  }
  function enrichLaneLabels() {
    const inner = $("cutTimelineInner");
    if (!inner) return;
    const labelBefore = (laneEl) => {
      const n = laneEl ? laneEl.previousElementSibling : null;
      return n && n.classList.contains("cut-track-label") ? n : null;
    };
    const setLabel = (labelEl, trackKey, name, onlyEye) => {
      if (!labelEl) return;
      const st = trackState(trackKey);
      let btns = laneBtn("hidden", trackKey, st.hidden, "Hide track " + name, LANE_SVG.eye);
      if (!onlyEye) {
        btns += laneBtn("locked", trackKey, st.locked, "Lock track " + name, LANE_SVG.lock);
        btns += laneBtn("muted", trackKey, st.muted, "Mute track " + name, LANE_SVG.vol);
      }
      const numKey = Number(trackKey);
      if (trackKey !== "audio" && numKey > 0 && numKey === videoTrackCount() - 1 && videoTrackCount() > 1 && !overlayClips(numKey).length) {
        btns += laneBtn("remove", trackKey, false, "Remove track " + name, LANE_SVG.x);
      }
      labelEl.innerHTML = '<span class="lane-name">' + esc(name) + '</span><span class="lane-btns">' + btns + "</span>";
    };
    setLabel(labelBefore($("cutVideoTrack")), 0, "VIDEO");
    setLabel(labelBefore($("cutTextTrack")), "text", "TEXT", true);
    setLabel(labelBefore($("cutAudioTrack")), "audio", "AUDIO");
    inner.querySelectorAll(".overlay-track-lane").forEach((lane) => {
      const n = Number(lane.dataset.track);
      setLabel(labelBefore(lane), n, "V" + (n + 1));
    });
  }
  function bindOverlayLaneDrop(lane, track) {
    lane.querySelectorAll(".cut-clip").forEach((el) => { el.draggable = true; });
    lane.addEventListener("dragstart", (event) => {
      const clipEl = event.target.closest(".cut-clip[data-clip-id]");
      if (!clipEl) return;
      draggedClip = clipEl.dataset.clipId;
      draggedEffect = "";
      draggedTransition = "";
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", draggedClip);
    });
    lane.addEventListener("dragover", (event) => {
      if (!draggedClip && !acceptsLookDrag()) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = draggedClip ? "move" : "copy";
      document.querySelectorAll(".effect-drop-target").forEach((item) => item.classList.remove("effect-drop-target"));
      if (acceptsLookDrag()) updateDropGhost(lane, event.clientX);
    });
    lane.addEventListener("dragleave", (event) => {
      if (!lane.contains(event.relatedTarget)) clearDropFeedback();
    });
    lane.addEventListener("drop", (event) => {
      if (!draggedClip && !acceptsLookDrag()) return;
      event.preventDefault();
      if (draggedEffect || draggedTransition) {
        const effect = draggedEffect || event.dataTransfer.getData(EFFECT_DRAG_TYPE);
        const transition = draggedTransition || event.dataTransfer.getData(TRANSITION_DRAG_TYPE);
        if (effect && !transition) {
          const placement = dropPlacement(lane, event.clientX);
          if (placement) applyEffect(effect, placement.clip.id, draggedEffectKind, placement.start);
          else {
            const t = event.target.closest("[data-clip-id]");
            if (t) applyEffect(effect, t.dataset.clipId, draggedEffectKind);
          }
        }
        draggedEffect = "";
        draggedTransition = "";
        clearDropFeedback();
        return;
      }
      const clip = findItem(draggedClip, "clip");
      const atTime = trackTimeAt(lane, event.clientX);
      draggedClip = "";
      clearDropFeedback();
      if (clip) moveClipToTrack(clip, track, atTime);
    });
  }
  function buildOverlayLanes() {
    const inner = $("cutTimelineInner");
    if (!inner) return;
    inner.querySelectorAll(".overlay-track-lane, .overlay-track-label").forEach((el) => el.remove());
    const videoLane = $("cutVideoTrack");
    if (!videoLane) return;
    const count = videoTrackCount();
    for (let n = count - 1; n >= 1; n -= 1) {
      const st = trackState(n);
      const lane = document.createElement("div");
      lane.className = "cut-track overlay-track-lane";
      lane.id = "cutTrack" + n;
      lane.dataset.track = String(n);
      lane.innerHTML = overlayClips(n).map((clip) => {
        const selected = state.selected?.kind === "clip" && state.selected.id === clip.id;
        const w = Math.max(12, clipDuration(clip) * PX_PER_SECOND);
        return '<div class="cut-clip' + (selected ? " selected" : "") + (st.locked ? " locked" : "") + '" data-clip-id="' + esc(clip.id) + '" data-track="' + n + '" style="left:' + (num(clip.start) * PX_PER_SECOND) + "px;width:" + w + 'px" title="' + esc(clip.name) + " · V" + (n + 1) + (st.locked ? " · locked" : "") + ' · drag to move, drag edges to trim"><span class="cut-clip-handle start" data-clip-handle="start" title="Trim start"></span><span class="cut-clip-name">' + esc(clip.name) + (clip.reverse ? " ↺" : "") + '</span><span class="cut-clip-duration">' + (clip.reverse ? "REV · " : "") + formatTime(clipDuration(clip)) + '</span><span class="cut-clip-handle end" data-clip-handle="end" title="Trim end"></span></div>';
      }).join("");
      const label = document.createElement("div");
      label.className = "cut-track-label overlay-track-label";
      label.dataset.labelTrack = String(n);
      label.textContent = "V" + (n + 1);
      const videoLabelEl = videoLane.previousElementSibling && videoLane.previousElementSibling.classList.contains("cut-track-label") ? videoLane.previousElementSibling : null;
      const insertAnchor = videoLabelEl || videoLane;
      insertAnchor.before(lane);
      lane.before(label);
      if (st.hidden) lane.classList.add("track-hidden");
      bindOverlayLaneDrop(lane, n);
    }
    positionLaneLabels();
    enrichLaneLabels();
  }

  // ---- Overlay preview compositing (CSS-positioned pool, one pair per track) ----
  const overlayPool = new Map();
  function getOverlayEls(track) {
    let pair = overlayPool.get(track);
    if (pair) return pair;
    const make = (kind) => {
      const el = document.createElement(kind);
      el.className = "cut-overlay-el hidden";
      if (kind === "video") { el.muted = true; el.playsInline = true; el.preload = "auto"; }
      const fx = $("cutFxCanvas");
      if (fx && fx.parentElement) fx.parentElement.insertBefore(el, fx);
      else if ($("cutPreview") && $("cutPreview").parentElement) $("cutPreview").parentElement.appendChild(el);
      return el;
    };
    pair = { video: make("video"), img: make("img"), clipId: "" };
    overlayPool.set(track, pair);
    return pair;
  }
  function overlayMediaTime(clip, t) {
    const local = clamp(t - num(clip.start), 0, clipDuration(clip));
    const speed = clipSpeed(clip);
    const srcStart = num(clip.sourceStart, 0);
    if (clip.reverse) return srcStart + Math.max(0, num(clip.duration, 5) - local * speed);
    return srcStart + local * speed;
  }
  function syncOverlays() {
    if (!state.project || !$("cutPreview")) return;
    const t = state.playhead;
    const count = videoTrackCount();
    for (let n = 1; n <= 7; n += 1) {
      const existing = overlayPool.get(n);
      if (n >= count) {
        if (existing) {
          existing.video.classList.add("hidden");
          existing.img.classList.add("hidden");
          try { existing.video.pause(); } catch { /* noop */ }
          existing.clipId = "";
        }
        continue;
      }
      const st = trackState(n);
      const clip = st.hidden ? null : overlayAt(n, t);
      const els = getOverlayEls(n);
      if (!clip) {
        els.video.classList.add("hidden");
        els.img.classList.add("hidden");
        try { els.video.pause(); } catch { /* noop */ }
        els.clipId = "";
        continue;
      }
      const settings = normalizeEffectSettings(clip);
      const widthPct = clamp(num(settings.scale, 1) * 100, 5, 200);
      const leftPct = (0.5 + clamp(num(settings.x, 0), -0.5, 0.5, 0)) * 100;
      const topPct = (0.5 + clamp(num(settings.y, 0), -0.5, 0.5, 0)) * 100;
      const rot = clamp(num(settings.rotation, 0), -180, 180, 0);
      const styleFor = (el) => {
        el.style.left = leftPct + "%";
        el.style.top = topPct + "%";
        el.style.width = widthPct + "%";
        el.style.transform = "translate(-50%,-50%) rotate(" + rot + "deg)";
        el.style.opacity = String(clamp(num(settings.opacity, 1), 0, 1, 1));
      };
      const local = t - num(clip.start);
      const filters = [];
      const b = 1 + clamp(clip.brightness, -0.5, 0.5, 0);
      const c = clamp(clip.contrast, 0.5, 2, 1);
      const s = clamp(clip.saturation, 0, 3, 1);
      if (b !== 1) filters.push("brightness(" + b.toFixed(2) + ")");
      if (c !== 1) filters.push("contrast(" + c.toFixed(2) + ")");
      if (s !== 1) filters.push("saturate(" + s.toFixed(2) + ")");
      for (const inst of activeEffectInstances(clip, true, local)) {
        if (CSS_LOOK_MAP[inst.id]) filters.push(scaleCssFilter(CSS_LOOK_MAP[inst.id], inst.amount));
      }
      const filterStr = filters.join(" ");
      if (clip.kind === "image") {
        const img = els.img;
        if (els.clipId !== clip.id) { els.clipId = clip.id; img.src = mediaUrlFor(clip.path); }
        els.video.classList.add("hidden");
        try { els.video.pause(); } catch { /* noop */ }
        img.classList.remove("hidden");
        img.style.filter = filterStr;
        styleFor(img);
      } else {
        const v = els.video;
        if (els.clipId !== clip.id) {
          els.clipId = clip.id;
          v.src = mediaUrlFor(clip.path);
          try { v.load(); } catch { /* noop */ }
        }
        els.img.classList.add("hidden");
        v.classList.remove("hidden");
        v.style.filter = filterStr;
        styleFor(v);
        const muted = st.muted || clip.muted;
        v.muted = muted;
        if (!muted) v.volume = clamp(num(clip.volume, 1), 0, 1, 1);
        if (Math.abs((v.playbackRate || 1) - clipSpeed(clip)) > 0.001) v.playbackRate = clipSpeed(clip);
        const media = overlayMediaTime(clip, t);
        if (v.readyState >= 1 && Math.abs((v.currentTime || 0) - media) > 0.12) {
          try { v.currentTime = media; } catch { /* noop */ }
        }
        if (liveState.playing && !clip.reverse && v.paused && v.readyState >= 2) v.play().catch(() => {});
        if (!liveState.playing && !v.paused) v.pause();
      }
    }
  }

  function renderTimeline() {
    const duration = projectDuration();
    const width = Math.max($("cutTimelineInner").parentElement.clientWidth - 62, duration * PX_PER_SECOND + 80, 480);
    $("cutTimelineInner").style.width = `${width}px`;
    const step = duration > 180 ? 30 : duration > 60 ? 10 : duration > 24 ? 5 : duration > 10 ? 2 : 1;
    let ticks = "";
    for (let t = 0; t <= Math.max(duration, 10); t += step) {
      const major = t % (step * 5) === 0;
      ticks += `<i class="cut-ruler-tick${major ? " major" : ""}" style="left:${62 + t * PX_PER_SECOND}px">${major ? `<span>${formatTime(t).slice(0, 5)}</span>` : ""}</i>`;
    }
    $("cutRuler").innerHTML = ticks;
    $("cutRuler").style.width = `${width}px`;

    const visuals = visualClips();
    const allV = allVisuals();
    const lookHtml = allV.map((clip, index) => {
      // One draggable segment per effect/filter instance, each with its own
      // timing window. Overlapping instances stack in order on the lane.
      const stack = normalizeEffectStack(clip);
      const primaryInst = [...stack].reverse().find((e) => e.enabled !== false) || stack[stack.length - 1] || null;
      return stack.map((inst, instIdx) => {
        const preset = EFFECTS.find((entry) => entry.id === inst.id);
        const selected = state.selected?.kind === "look-seg" && state.selected.id === clip.id && (state.selected.effectUid ? state.selected.effectUid === inst.uid : primaryInst?.uid === inst.uid);
        const color = LOOK_COLORS[(index + instIdx) % LOOK_COLORS.length];
        const left = clipBaseStart(clip) + inst.start;
        const width = Math.max(14, inst.duration * PX_PER_SECOND);
        return `<div class="cut-look-segment${selected ? " selected" : ""}${inst.enabled === false ? " disabled" : ""}" data-clip-id="${esc(clip.id)}" data-look-clip-id="${esc(clip.id)}" data-effect-uid="${esc(inst.uid)}" style="left:${left * PX_PER_SECOND}px;width:${width}px;--look-color:${color}" title="${esc(preset?.label || inst.id)} · ${Math.round(clamp(inst.amount, 0, 1, 1) * 100)}% strength · ${inst.start.toFixed(2)}s + ${inst.duration.toFixed(2)}s · drag to move, drag either edge to resize"><span>${esc(preset?.label || inst.id)}</span><button class="cut-look-handle start" type="button" data-effect-handle="start" data-effect-uid="${esc(inst.uid)}" aria-label="Resize effect start"></button><button class="cut-look-handle end" type="button" data-effect-handle="end" data-effect-uid="${esc(inst.uid)}" aria-label="Resize effect end"></button></div>`;
      }).join("");
    }).join("") + detachedLooks().map((look, index) => {
      const preset = EFFECTS.find((item) => item.id === look.effect);
      const selected = state.selected?.kind === "look" && state.selected.id === look.id;
      const color = LOOK_COLORS[(visuals.length + index) % LOOK_COLORS.length];
      const width = Math.max(14, num(look.duration, 5) * PX_PER_SECOND);
      return `<div class="cut-look-segment detached${selected ? " selected" : ""}" data-look-id="${esc(look.id)}" style="left:${num(look.start) * PX_PER_SECOND}px;width:${width}px;--look-color:${color}" title="${esc(preset?.label || look.effect)} · detached look · attach it to a video or image clip"><span>${esc(preset?.label || look.effect)} · FREE</span><button class="cut-look-handle start" type="button" data-look-handle="start" aria-label="Resize detached look start"></button><button class="cut-look-handle end" type="button" data-look-handle="end" aria-label="Resize detached look end"></button></div>`;
    }).join("");
    const videoHtml = visuals.map((clip, index) => {
      const left = visualStart(index);
      const w = Math.max(12, clipDuration(clip) * PX_PER_SECOND);
      const selected = state.selected?.kind === "clip" && state.selected.id === clip.id;
      return `<div class="cut-clip${selected ? " selected" : ""}" data-clip-id="${esc(clip.id)}" style="left:${left * PX_PER_SECOND}px;width:${w}px" title="${esc(clip.name)}${clip.reverse ? " · reversed" : ""} · drag to move, drag edges to trim"><span class="cut-clip-handle start" data-clip-handle="start" title="Trim start"></span><span class="cut-clip-name">${esc(clip.name)}${clip.reverse ? " ↺" : ""}</span><span class="cut-clip-duration">${clip.reverse ? "REV · " : ""}${formatTime(clipDuration(clip))}</span><span class="cut-clip-handle end" data-clip-handle="end" title="Trim end"></span></div>`;
    }).join("");
    const transitionHtml = visuals.slice(0, -1).map((clip, index) => {
      const styles = normalizeTransitionInstances(clip).filter((t) => t.enabled !== false).map((t) => t.id);
      const style = styles[0] || "";
      if (!style) return "";
      const transition = TRANSITIONS.find((item) => item.id === style);
      const join = visualStart(index) + clipDuration(clip);
      const bounds = clipTransitionBounds(clip);
      const left = join + bounds.start;
      const selected = state.selected?.kind === "transition" && state.selected.id === clip.id;
      const duration = bounds.duration;
      const markerWidth = Math.max(14, duration * PX_PER_SECOND);
      const badge = styles.length > 1 ? `↔${styles.length}` : "↔";
      return `<button class="cut-transition-marker${selected ? " selected" : ""}" type="button" data-clip-id="${esc(clip.id)}" data-transition-clip-id="${esc(clip.id)}" data-transition-style="${esc(style)}" style="left:${left * PX_PER_SECOND}px;width:${markerWidth}px" title="${esc(styles.map((s) => TRANSITIONS.find((t) => t.id === s)?.label || s).join(" + "))} · ${duration.toFixed(2)}s · drag to move, drag edges to resize" aria-label="Edit ${esc(transition?.label || style)} transition">${badge}<span class="cut-transition-handle start" data-transition-handle="start" role="separator" tabindex="0" aria-label="Resize transition start" aria-valuemin="${left.toFixed(2)}" aria-valuemax="${(left + duration - 0.05).toFixed(2)}" aria-valuenow="${left.toFixed(2)}"></span><span class="cut-transition-handle end" data-transition-handle="end" role="separator" tabindex="0" aria-label="Resize transition end" aria-valuemin="${(left + 0.05).toFixed(2)}" aria-valuemax="${(left + bounds.maxDuration).toFixed(2)}" aria-valuenow="${(left + duration).toFixed(2)}"></span></button>`;
    }).join("");
    const textHtml = state.project.texts.map((text) => {
      const selected = state.selected?.kind === "text" && state.selected.id === text.id;
      return `<div class="cut-clip text-clip${selected ? " selected" : ""}" data-text-id="${esc(text.id)}" style="left:${num(text.start) * PX_PER_SECOND}px;width:${Math.max(12, clipDuration(text) * PX_PER_SECOND)}px" title="${esc(text.text || "TEXT")} · drag edges to trim"><span class="cut-clip-handle start" data-clip-handle="start" title="Trim start"></span><span class="cut-clip-name">${esc(text.text || "TEXT")}</span><span class="cut-clip-duration">${formatTime(clipDuration(text))}</span><span class="cut-clip-handle end" data-clip-handle="end" title="Trim end"></span></div>`;
    }).join("");
    const audioHtml = audioClips().map((clip) => {
      const selected = state.selected?.kind === "clip" && state.selected.id === clip.id;
      return `<div class="cut-clip audio-clip${selected ? " selected" : ""}" data-audio-id="${esc(clip.id)}" style="left:${num(clip.start) * PX_PER_SECOND}px;width:${Math.max(12, clipDuration(clip) * PX_PER_SECOND)}px" title="${esc(clip.name)} · drag edges to trim"><span class="cut-clip-handle start" data-clip-handle="start" title="Trim start"></span><span class="cut-clip-name">${esc(clip.name)}${clip.reverse ? " ↺" : ""}</span><span class="cut-clip-duration">${clip.reverse ? "REV · " : ""}${formatTime(clipDuration(clip))}</span><span class="cut-clip-handle end" data-clip-handle="end" title="Trim end"></span></div>`;
    }).join("");
    $("cutLookTrack").innerHTML = lookHtml;
    $("cutVideoTrack").innerHTML = videoHtml + transitionHtml;
    $("cutTextTrack").innerHTML = textHtml;
    $("cutAudioTrack").innerHTML = audioHtml;
    buildOverlayLanes();
    paintMultiSelection();
    $("cutTimelineStatus").textContent = `${state.project.clips.length} MEDIA · ${state.project.texts.length} TEXT · ${formatTime(duration)}`;
    $("cutSeek").max = String(Math.max(0.1, duration));
  }

  function field(label, prop, value, type = "number", extra = "") {
    if (type === "select") return `<label>${label}<select class="cut-field" data-prop="${prop}" ${extra}>${value}</select></label>`;
    if (type === "textarea") return `<label>${label}<textarea class="cut-field" data-prop="${prop}" ${extra}>${esc(value)}</textarea></label>`;
    if (type === "color") return `<label>${label}<input class="cut-field" type="color" data-prop="${prop}" value="${esc(value)}" ${extra} /></label>`;
    return `<label>${label}<input class="cut-field" type="${type}" data-prop="${prop}" value="${esc(value)}" ${extra} /></label>`;
  }
  const options = (values, current) => values.map((v) => `<option value="${esc(v)}"${v === current ? " selected" : ""}>${esc(v.replace(/([a-z])([A-Z])/g, "$1 $2").toUpperCase())}</option>`).join("");
  const catalogOptions = (catalog, current) => catalog.map((item) => `<option value="${esc(item.id)}"${item.id === current ? " selected" : ""}>${esc(item.label.toUpperCase())}</option>`).join("");
  const range = (label, prop, value, min, max, stepValue = 0.01) => `<label class="cut-range-row"><span>${label}</span><input type="range" data-prop="${prop}" min="${min}" max="${max}" step="${stepValue}" value="${value}" /><output data-output="${prop}">${Number(value).toFixed(stepValue < 0.1 ? 2 : 1)}</output></label>`;
  const backgroundControls = (background) => `
    <div class="cut-form-row">${field("MODE", "backgroundMode", options(["blur", "solid", "mirror"], background.mode), "select")}${field("COLOUR", "backgroundColor", background.color, "color")}</div>
    ${range("BLUR", "backgroundBlur", background.blur, 0, 40, 1)}${range("DIM", "backgroundDim", background.dim, 0, 0.85)}${range("ZOOM", "backgroundZoom", background.zoom, 1, 2)}${range("DRIFT", "backgroundDrift", background.drift, 0, 0.3)}${range("SPEED", "backgroundSpeed", background.speed, 0.1, 4, 0.1)}`;

  function renderInspector() {
    const item = selectedItem();
    const background = normalizeBackground(state.project.background);
    if (!item) {
      $("cutInspectorTitle").textContent = "PROJECT";
      $("cutInspectorKind").textContent = "CANVAS";
      const ratioButtons = Object.entries(RATIOS).map(([ratio, dims]) => `<button class="cut-ratio-btn${state.project.ratio === ratio ? " active" : ""}" type="button" data-ratio="${ratio}">${ratio}<br><span>${dims[0]}×${dims[1]}</span></button>`).join("");
      $("cutInspectorBody").innerHTML = `
        <div class="cut-inspector-section"><p class="cut-kicker">ASPECT RATIO</p><div class="cut-ratio-grid">${ratioButtons}</div><p class="cut-inspector-note">Changing the canvas reframes every visual clip. Text keeps its timeline position.</p></div>
        <div class="cut-inspector-section"><p class="cut-kicker">PROJECT</p><div class="cut-form-row">${field("WIDTH", "width", state.project.width, "number", 'min="320" max="3840" step="2"')}${field("HEIGHT", "height", state.project.height, "number", 'min="180" max="2160" step="2"')}</div><p class="cut-inspector-note">Local H.264/AAC previews and exports. Nothing is uploaded to render.</p></div>
        <div class="cut-inspector-section"><p class="cut-kicker">CANVAS BACKGROUND</p>${backgroundControls(background)}<p class="cut-inspector-note">Visible around contained footage. Drift and speed animate the blurred or mirrored background.</p></div>
        <div class="cut-inspector-section"><p class="cut-kicker">OUTPUT</p><p class="cut-inspector-note">${esc(state.outputDir || "Videos / Capri Cut")}</p><button class="cut-btn wide quiet" type="button" data-action="choose-output">CHOOSE FOLDER</button></div>`;
      return;
    }

    if (state.selected.kind === "text") {
      $("cutInspectorTitle").textContent = "TEXT";
      $("cutInspectorKind").textContent = String(item.animation || "none").toUpperCase();
      $("cutInspectorBody").innerHTML = `
        <div class="cut-inspector-section">${field("WORDING", "text", item.text, "textarea", 'maxlength="500"')}<div class="cut-form-row">${field("FONT", "font", options(FONTS, item.font), "select")}${field("SIZE", "size", item.size, "number", 'min="12" max="160"')}</div><div class="cut-form-row">${field("COLOUR", "color", item.color, "color")}${field("OUTLINE", "outlineColor", item.outlineColor, "color")}</div><div class="cut-form-row"><label class="cut-preset${item.bold ? " active" : ""}"><input type="checkbox" data-prop="bold" ${item.bold ? "checked" : ""} /> BOLD</label><label class="cut-preset${item.italic ? " active" : ""}"><input type="checkbox" data-prop="italic" ${item.italic ? "checked" : ""} /> ITALIC</label></div><button class="cut-btn wide${num(item.backgroundAlpha) === 0 ? " accent" : " quiet"}" type="button" data-action="clear-text-bg">${num(item.backgroundAlpha) === 0 ? "NO BACKGROUND (ACTIVE)" : "REMOVE TEXT BACKGROUND"}</button></div>
        <div class="cut-inspector-section"><p class="cut-kicker">TIMING & POSITION</p><div class="cut-form-row">${field("START", "start", item.start, "number", 'min="0" step="0.1"')}${field("DURATION", "duration", item.duration, "number", 'min="0.2" max="600" step="0.1"')}</div><div class="cut-form-row">${field("POS X", "x", num(item.x, 0.5).toFixed(2), "number", 'min="0.05" max="0.95" step="0.01"')}${field("POS Y", "y", num(item.y, 0.5).toFixed(2), "number", 'min="0.05" max="0.95" step="0.01"')}</div><div class="cut-form-row"><button class="cut-mini quiet" type="button" data-action="center-item">CENTER</button><button class="cut-mini quiet" type="button" data-action="reset-transform">RESET POS</button></div><div class="cut-form-row">${field("ANCHOR", "position", options(["top", "middle", "bottom"], item.position), "select")}${field("ANIMATION", "animation", options(TEXT_ANIMATIONS, item.animation), "select")}</div>${range("OUTLINE", "outline", item.outline, 0, 10, 0.1)}${range("SHADOW", "shadow", item.shadow, 0, 10, 0.1)}${range("OPACITY", "opacity", item.opacity, 0, 1)}${range("BG OPACITY", "backgroundAlpha", item.backgroundAlpha, 0, 1)}</div>`;
      return;
    }

    if (state.selected.kind === "look") {
      $("cutInspectorTitle").textContent = "DETACHED LOOK";
      $("cutInspectorKind").textContent = "FILTER";
      const settings = normalizeEffectSettings(item);
      const targets = visualClips().map((clip, index) => `<option value="${esc(clip.id)}">${index + 1}. ${esc(clip.name)}</option>`).join("");
      $("cutInspectorBody").innerHTML = `
        <div class="cut-inspector-section"><p class="cut-kicker">LOOK / FILTER</p><div class="cut-form-row one">${field("EFFECT", "effect", catalogOptions(EFFECTS, item.effect), "select")}</div><label class="cut-range-row"><span>STRENGTH</span><input type="range" data-prop="effectAmount" min="0" max="100" step="1" value="${Math.round(clamp(item.effectAmount, 0, 1, 1) * 100)}" /><output data-output="effectAmount">${Math.round(clamp(item.effectAmount, 0, 1, 1) * 100)}</output></label>${range("OPACITY", "effectOpacity", settings.opacity, 0, 1)}${range("SCALE", "effectScale", settings.scale, 0.25, 3)}${range("POSITION X", "effectX", settings.x, -0.5, 0.5)}${range("POSITION Y", "effectY", settings.y, -0.5, 0.5)}${range("ROTATION", "effectRotation", settings.rotation, -180, 180, 1)}${range("MOTION", "effectMotion", settings.motion, 0, 1)}${range("MOTION SPEED", "effectSpeed", settings.speed, 0.1, 4, 0.1)}</div>
        <div class="cut-inspector-section"><p class="cut-kicker">LOOK TIMING</p><div class="cut-form-row">${field("START", "start", item.start, "number", 'min="0" step="0.1"')}${field("DURATION", "duration", item.duration, "number", 'min="0.1" max="3600" step="0.1"')}</div>${range("EFFECT LENGTH", "effectDuration", settings.duration, 0.1, Math.max(0.1, clipDuration(item)), 0.1)}<p class="cut-inspector-note">This look stays on the timeline after its media is deleted. Attach it when you choose another clip.</p></div>
        <div class="cut-inspector-section"><p class="cut-kicker">ATTACH TO MEDIA</p>${targets ? `<label>VIDEO OR IMAGE<select class="cut-field" data-look-target>${targets}</select></label><button class="cut-btn wide accent" type="button" data-action="attach-look">ATTACH LOOK</button>` : '<p class="cut-inspector-note">Import a video or image clip to attach this look.</p>'}</div>
        <div class="cut-inspector-section"><p class="cut-kicker">MANUAL ADJUSTMENTS</p>${range("BRIGHT", "brightness", item.brightness, -0.5, 0.5)}${range("CONTRAST", "contrast", item.contrast, 0.5, 2)}${range("SATURATION", "saturation", item.saturation, 0, 3)}</div>
        <div class="cut-inspector-section"><div class="cut-form-row"><button class="cut-mini quiet" type="button" data-action="dup-selected">DUPLICATE LOOK</button><button class="cut-mini cut-no" type="button" data-action="del-selected">DELETE LOOK</button></div></div>`;
      return;
    }

    $("cutInspectorTitle").textContent = state.selected?.kind === "look-seg"
      ? "LOOK STACK"
      : state.selected?.kind === "transition"
        ? "TRANSITION"
        : (item.kind === "audio" ? "AUDIO CLIP" : "VIDEO CLIP");
    $("cutInspectorKind").textContent = state.selected?.kind === "look-seg"
      ? "EFFECTS"
      : state.selected?.kind === "transition"
        ? "JOIN"
        : String(item.kind).toUpperCase();
    const reverseControl = `<div class="cut-form-row one"><label class="cut-preset${item.reverse ? " active" : ""}"><input type="checkbox" data-prop="reverse" ${item.reverse ? "checked" : ""} /> REVERSE ${item.kind === "audio" ? "AUDIO" : "VIDEO"}</label></div>`;
    const soundControls = `${range("VOLUME", "volume", item.volume, 0, 2)}<div class="cut-form-row one">${field("AUDIO FINISH", "audioEffect", catalogOptions(AUDIO_EFFECTS, item.audioEffect || "none"), "select")}</div>${range("FADE IN", "fadeIn", item.fadeIn, 0, 5, 0.1)}${range("FADE OUT", "fadeOut", item.fadeOut, 0, 5, 0.1)}<label class="cut-preset${item.muted ? " active" : ""}"><input type="checkbox" data-prop="muted" ${item.muted ? "checked" : ""} /> MUTE</label>`;
    const effectSettings = normalizeEffectSettings(item);
    const joinTransition = clipTransitionBounds(item);
    const effectStack = normalizeEffectStack(item);
    const stackHtml = effectStack.length ? `<div class="cut-stack-list">${effectStack.map((entry, idx) => {
      const f = EFFECTS.find((e) => e.id === entry.id);
      const pct = Math.round(clamp(entry.amount, 0, 1, 1) * 100);
      const on = entry.enabled !== false;
      return `<div class="cut-stack-item${on ? "" : " disabled"}" data-stack-idx="${idx}">
        <div class="cut-stack-head">
          <button class="cut-stack-toggle${on ? " on" : ""}" type="button" data-stack-toggle="${idx}" title="${on ? "Disable" : "Enable"}">${on ? "ON" : "OFF"}</button>
          <button class="cut-stack-name" type="button" data-stack-select="${idx}" title="Edit this instance">${esc(f?.label || entry.id)}${entry.kind === "filter" ? " · FILTER" : ""} · ${Number(entry.start).toFixed(1)}s/${Number(entry.duration).toFixed(1)}s</button>
          <div class="cut-stack-actions">
            <button class="cut-stack-btn" type="button" data-stack-up="${idx}" ${idx === 0 ? "disabled" : ""} title="Move up">&#8593;</button>
            <button class="cut-stack-btn" type="button" data-stack-down="${idx}" ${idx === effectStack.length - 1 ? "disabled" : ""} title="Move down">&#8595;</button>
            <button class="cut-stack-btn" type="button" data-stack-dup="${idx}" title="Duplicate">&#43;</button>
            <button class="cut-stack-btn danger" type="button" data-stack-del="${idx}" title="Remove">&times;</button>
          </div>
        </div>
        <label class="cut-stack-slider"><input type="range" data-stack-amount="${idx}" min="0" max="100" step="1" value="${pct}" /><output>${pct}%</output></label>
      </div>`;
    }).join("")}</div>` : "";
    const transInstances = item.kind !== "audio" ? normalizeTransitionInstances(item) : [];
    const transHtml = transInstances.length ? `<div class="cut-stack-list">${transInstances.map((entry, idx) => {
      const tr = TRANSITIONS.find((x) => x.id === entry.id);
      const on = entry.enabled !== false;
      return `<div class="cut-stack-item${on ? "" : " disabled"}"><div class="cut-stack-head"><button class="cut-stack-toggle${on ? " on" : ""}" type="button" data-trans-toggle="${idx}" title="${on ? "Disable" : "Enable"}">${on ? "ON" : "OFF"}</button><span class="cut-stack-name">${esc(tr?.label || entry.id)}</span><div class="cut-stack-actions"><button class="cut-stack-btn danger" type="button" data-remove-trans-idx="${idx}" title="Remove only this transition">&times;</button></div></div></div>`;
    }).join("")}</div>` : "";
    const mediaControls = item.kind === "audio" ? `
      <div class="cut-inspector-section"><p class="cut-kicker">TIMING</p><div class="cut-form-row">${field("START", "start", item.start, "number", 'min="0" step="0.1"')}${field("DURATION", "duration", item.duration, "number", 'min="0.2" max="3600" step="0.1"')}</div>${reverseControl}</div>
      <div class="cut-inspector-section"><p class="cut-kicker">SOUND</p>${soundControls}</div>` : `
      <div class="cut-inspector-section"><p class="cut-kicker">TRIM & MOTION</p><div class="cut-form-row">${field("SOURCE IN", "sourceStart", item.sourceStart, "number", 'min="0" step="0.1"')}${field("LENGTH", "duration", item.duration, "number", 'min="0.2" max="3600" step="0.1"')}</div>${range("SPEED", "speed", item.speed, 0.25, 4, 0.05)}<div class="cut-form-row one">${field("FRAME FIT", "fit", options(["contain", "cover", "stretch"], item.fit), "select")}</div><div class="cut-form-row one"><span class="cut-field-label">TRACK</span><div class="lane-btns" style="flex-wrap:wrap">${trackButtonsHtml(item)}</div></div><div class="cut-form-row"><button class="cut-mini quiet" type="button" data-action="center-item">CENTER</button><button class="cut-mini quiet" type="button" data-action="reset-transform">RESET TRANSFORM</button></div>${item.kind === "video" ? reverseControl : ""}</div>
      <div class="cut-inspector-section"><p class="cut-kicker">EFFECT STACK (${effectStack.length})</p>${stackHtml}<div class="cut-form-row one">${field("ADD EFFECT / FILTER TO STACK", "effect", catalogOptions(EFFECTS, "none"), "select")}</div><label class="cut-range-row"><span>STRENGTH</span><input type="range" data-prop="effectAmount" min="0" max="100" step="1" value="${Math.round(clamp(item.effectAmount, 0, 1, 1) * 100)}" /><output data-output="effectAmount">${Math.round(clamp(item.effectAmount, 0, 1, 1) * 100)}</output></label>${range("OPACITY", "effectOpacity", effectSettings.opacity, 0, 1)}${range("SCALE", "effectScale", effectSettings.scale, 0.25, 3)}${range("POSITION X", "effectX", effectSettings.x, -0.5, 0.5)}${range("POSITION Y", "effectY", effectSettings.y, -0.5, 0.5)}${range("ROTATION", "effectRotation", effectSettings.rotation, -180, 180, 1)}${range("MOTION", "effectMotion", effectSettings.motion, 0, 1)}${range("MOTION SPEED", "effectSpeed", effectSettings.speed, 0.1, 4, 0.1)}<p class="cut-kicker">LOOK TIMING</p>${range("START", "effectStart", effectSettings.start, 0, Math.max(0.1, clipDuration(item) - 0.1), 0.1)}${range("DURATION", "effectDuration", effectSettings.duration, 0.1, Math.max(0.1, clipDuration(item) - effectSettings.start), 0.1)}<p class="cut-inspector-note">Drag either edge of the look on the timeline for precise timing.</p>${range("BRIGHT", "brightness", item.brightness, -0.5, 0.5)}${range("CONTRAST", "contrast", item.contrast, 0.5, 2)}${range("SATURATION", "saturation", item.saturation, 0, 3)}</div>
      <div class="cut-inspector-section"><p class="cut-kicker">JOIN AFTER CLIP</p>${transHtml}<div class="cut-form-row one">${field("ADD TRANSITION TO THIS JOIN", "transitionStyle", catalogOptions(TRANSITIONS, "cut"), "select")}</div>${range("LENGTH", "transitionDuration", joinTransition.duration || clamp(item.transition?.duration, 0.05, 1.5, 0.45), 0.05, 1.5, 0.05)}${item.transition?.style && item.transition.style !== "cut" ? range("START OFFSET", "transitionStart", joinTransition.start, -joinTransition.duration, -0.05, 0.05) : ""}<p class="cut-inspector-note">Drag the transition or its edges on the timeline.</p></div>
      <details class="cut-inspector-section cut-background-details"><summary>CANVAS BACKGROUND</summary>${backgroundControls(background)}<p class="cut-inspector-note">Applies to the whole canvas around contained footage.</p></details>
      <div class="cut-inspector-section"><p class="cut-kicker">SOUND</p>${soundControls}</div>`;
    if (state.selected?.kind === "look-seg" && item.kind !== "audio") {
      const inst = selectedEffectInstance(item);
      $("cutInspectorTitle").textContent = "EFFECT INSTANCE";
      $("cutInspectorKind").textContent = inst ? (inst.kind === "filter" ? "FILTER" : "EFFECT") : "NONE";
      if (!inst) {
        $("cutInspectorBody").innerHTML = `<div class="cut-inspector-section"><p class="cut-inspector-note">This clip has no effects or filters yet. Pick one from the EFFECTS or FILTERS panel, or ADD one from the clip inspector.</p></div>`;
        return;
      }
      const preset = EFFECTS.find((e) => e.id === inst.id);
      const instIdx = effectStack.findIndex((e) => e.uid === inst.uid);
      const totalDur = Math.max(0.1, clipDuration(item));
      const on = inst.enabled !== false;
      $("cutInspectorBody").innerHTML = `
        <div class="cut-inspector-section"><p class="cut-kicker"><span class="cut-fx-swatch" style="background:${preset?.swatch || "#27323f"}"></span>${esc(preset?.label || inst.id).toUpperCase()} · INSTANCE ${instIdx + 1} OF ${effectStack.length}</p>
        <label class="cut-range-row"><span>STRENGTH</span><input type="range" data-effect-instance="amount" min="0" max="100" step="1" value="${Math.round(clamp(inst.amount, 0, 1, 1) * 100)}" /><output data-output="fxInstanceAmount">${Math.round(clamp(inst.amount, 0, 1, 1) * 100)}</output></label>
        <label class="cut-range-row"><span>START</span><input type="range" data-effect-instance="start" min="0" max="${Math.max(0.1, totalDur - 0.1)}" step="0.1" value="${inst.start}" /><output data-output="fxInstanceStart">${Number(inst.start).toFixed(1)}</output></label>
        <label class="cut-range-row"><span>LENGTH</span><input type="range" data-effect-instance="duration" min="0.1" max="${Math.max(0.1, totalDur - inst.start)}" step="0.1" value="${inst.duration}" /><output data-output="fxInstanceDuration">${Number(inst.duration).toFixed(1)}</output></label>
        <div class="cut-form-row">
          <button class="cut-mini${on ? " accent" : " quiet"}" type="button" data-fxinst-toggle>${on ? "ENABLED" : "DISABLED"}</button>
          <button class="cut-mini quiet" type="button" data-fxinst-dup>DUPLICATE</button>
          <button class="cut-mini quiet" type="button" data-fxinst-reset>RESET</button>
          <button class="cut-mini quiet" type="button" data-fxinst-up ${instIdx === 0 ? "disabled" : ""}>MOVE UP</button>
          <button class="cut-mini quiet" type="button" data-fxinst-down ${instIdx === effectStack.length - 1 ? "disabled" : ""}>MOVE DOWN</button>
          <button class="cut-mini quiet" type="button" data-action="select-clip-owner">CLIP SETTINGS</button>
          <button class="cut-mini cut-no" type="button" data-fxinst-del>DELETE INSTANCE</button>
        </div>
        <p class="cut-inspector-note">This instance covers ${inst.start.toFixed(2)}s to ${(inst.start + inst.duration).toFixed(2)}s of the clip. Drag its segment or either edge on the LOOK lane to move and resize it. Clip transform, grade and sound live in CLIP SETTINGS.</p></div>
        <div class="cut-inspector-section"><p class="cut-kicker">EFFECT STACK (${effectStack.length})</p>${stackHtml}</div>`;
      return;
    }
    if (state.selected?.kind === "transition" && item.kind !== "audio") {
      const list = normalizeTransitionInstances(item);
      const inst = (state.selected?.transitionUid && list.find((t) => t.uid === state.selected.transitionUid)) || list.find((t) => t.enabled !== false) || list[0];
      const tr = inst ? TRANSITIONS.find((x) => x.id === inst.id) : null;
      const bounds = clipTransitionBounds(item);
      if (!inst) {
        $("cutInspectorBody").innerHTML = `<div class="cut-inspector-section"><p class="cut-inspector-note">No transition at this join yet. Pick one from the TRANSITIONS panel or add one below.</p><div class="cut-form-row one">${field("ADD TRANSITION TO THIS JOIN", "transitionStyle", catalogOptions(TRANSITIONS, "cut"), "select")}</div></div>`;
        return;
      }
      $("cutInspectorBody").innerHTML = `
        <div class="cut-inspector-section"><p class="cut-kicker">${esc(tr?.label || inst.id).toUpperCase()} · TRANSITION</p>
        <label class="cut-range-row"><span>DURATION</span><input type="range" data-transition-instance="duration" min="0.05" max="${Math.max(0.05, bounds.maxDuration || 1.5)}" step="0.05" value="${inst.duration}" /><output data-output="trInstanceDuration">${Number(inst.duration).toFixed(2)}s</output></label>
        <div class="cut-form-row">
          <button class="cut-mini${inst.enabled !== false ? " accent" : " quiet"}" type="button" data-action="toggle-transition">${inst.enabled !== false ? "ENABLED" : "DISABLED"}</button>
          <button class="cut-mini quiet" type="button" data-action="preview-transition">PREVIEW</button>
          <button class="cut-mini quiet" type="button" data-action="dup-transition">DUPLICATE</button>
          <button class="cut-mini quiet" type="button" data-action="select-clip-owner">CLIP SETTINGS</button>
          <button class="cut-mini cut-no" type="button" data-action="del-transition">DELETE TRANSITION</button>
        </div>
        <p class="cut-inspector-note">This transition sits at the join after “${esc(item.name || "clip")}” and covers ${Number(inst.start).toFixed(2)}s to ${(Number(inst.start) + Number(inst.duration)).toFixed(2)}s around the cut. Drag its marker or edges on the timeline to move and resize it. The duration slider edits this instance only.</p></div>
        <div class="cut-inspector-section"><p class="cut-kicker">TRANSITIONS AT THIS JOIN (${list.length})</p>${transHtml}</div>`;
      return;
    }
    $("cutInspectorBody").innerHTML = mediaControls;
  }

  function renderPlayhead() {
    const duration = projectDuration();
    state.playhead = clamp(state.playhead, 0, Math.max(0.1, duration));
    $("cutPlayhead").style.left = `${62 + state.playhead * PX_PER_SECOND}px`;
    $("cutSeek").value = String(state.playhead);
    $("cutTime").textContent = `${formatTime(state.playhead)} / ${formatTime(duration)}`;
    $("cutSeek").style.setProperty("--seek-progress", `${duration > 0 ? state.playhead / duration * 100 : 0}%`);
    $("cutPlayhead").setAttribute("aria-valuemax", String(Math.max(0.1, duration)));
    $("cutPlayhead").setAttribute("aria-valuenow", state.playhead.toFixed(2));
    $("cutPlayhead").setAttribute("aria-valuetext", `${formatTime(state.playhead)} of ${formatTime(duration)}`);
    const playing = liveState.playing;
    const playSvg = `<svg class="cut-ico" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4" fill="currentColor"/></svg>`;
    const pauseSvg = `<svg class="cut-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/></svg>`;
    document.querySelectorAll("[data-playback]").forEach((toggle) => {
      // Only swap the icon when the state actually changes: replacing the
      // button's SVG every frame detaches the node under the user's mouse
      // mid-click and the click never lands ("pause sometimes doesn't work").
      if (toggle.dataset.playingState !== String(playing)) {
        toggle.dataset.playingState = String(playing);
        toggle.innerHTML = playing ? pauseSvg : playSvg;
        toggle.setAttribute("aria-label", playing ? "Pause video" : "Play video");
      }
      toggle.classList.toggle("active", playing);
      toggle.setAttribute("aria-pressed", String(playing));
    });
    renderCanvasOverlay();
  }

  function visualAt(time) {
    const visuals = visualClips();
    for (let i = 0; i < visuals.length; i += 1) {
      const start = visualStart(i);
      if (time >= start && time < start + clipDuration(visuals[i])) return visuals[i];
    }
    return time <= 0 ? visuals[0] || null : visuals[visuals.length - 1] || null;
  }

  function renderActiveLook() {
    const selected = selectedItem();
    const playing = liveState.playing;
    const clip = playing ? visualAt(state.playhead) : selected && selected.kind === "clip" && selected.kind !== "audio" ? selected : visualAt(state.playhead);
    const detached = !playing && selected?.kind === "look" ? selected : null;
    const owner = detached || clip;
    const look = owner && owner.effect !== "none" ? EFFECTS.find((item) => item.id === owner.effect) : null;
    const panel = $("cutActiveLook");
    panel.classList.toggle("hidden", !look);
    panel.setAttribute("aria-hidden", String(!look));
    state.lookId = detached ? detached.id : "";
    state.lookClipId = !detached && look ? clip.id : "";
    if (!look) return;
    $("cutActiveLookName").textContent = look.label.toUpperCase();
    $("cutLookAmount").value = String(Math.round(clamp(owner.effectAmount, 0, 1, 1) * 100));
    panel.title = `${look.label} · ${Math.round(clamp(owner.effectAmount, 0, 1, 1) * 100)}% strength`;
  }

  function seekTo(value) {
    state.playhead = clamp(value, 0, projectDuration());
    syncLivePreview();
    renderPlayhead();
  }

  // Canonical multi-instance effect stack for a clip. Each entry is an
  // independent instance with its own uid (never the preset id, so the same
  // preset can be added twice), amount, enabled flag, clip-relative
  // start/duration, order and parameters. The normalized list is written
  // back to clip.effects so uids stay stable across renders and saves.
  function normalizeEffectStack(clip) {
    if (!clip || clip.kind === "audio") return [];
    const total = Math.max(0.1, clipDuration(clip));
    const legacy = normalizeEffectSettings(clip);
    const seen = new Set();
    const list = [];
    const raw = Array.isArray(clip.effects) ? clip.effects : [];
    for (const entry of raw) {
      const isStr = typeof entry === "string";
      const id = String(isStr ? entry : (entry?.id || entry?.filterId || entry?.effectId || ""));
      if (!id || id === "none" || !EFFECT_IDS.has(id)) continue;
      let instUid = isStr ? "" : String(entry?.uid || "");
      if (!instUid || seen.has(instUid)) instUid = uid("fx");
      seen.add(instUid);
      const start = clamp(isStr ? undefined : entry?.start, 0, Math.max(0, total - 0.1), legacy.start);
      const duration = clamp(isStr ? undefined : entry?.duration, 0.1, Math.max(0.1, total - start), legacy.duration);
      list.push({
        uid: instUid,
        id,
        kind: !isStr && (entry?.kind === "filter" || entry?.filterId) ? "filter" : "effect",
        amount: clamp(isStr ? clip.effectAmount : entry?.amount, 0, 1, 1),
        enabled: isStr ? true : entry?.enabled !== false,
        start,
        duration,
        order: list.length,
        parameters: !isStr && entry?.parameters && typeof entry.parameters === "object" && !Array.isArray(entry.parameters) ? { ...entry.parameters } : {},
      });
    }
    if (!list.length && clip.effect && clip.effect !== "none" && EFFECT_IDS.has(clip.effect)) {
      list.push({ uid: uid("fx"), id: clip.effect, kind: "effect", amount: clamp(clip.effectAmount, 0, 1, 1), enabled: true, start: legacy.start, duration: legacy.duration, order: 0, parameters: {} });
    }
    clip.effects = list;
    return list;
  }

  function primaryEffectInstance(clip) {
    const stack = normalizeEffectStack(clip);
    return [...stack].reverse().find((e) => e.enabled !== false) || stack[stack.length - 1] || null;
  }

  // clip.effect / effectAmount / effectSettings.start+duration mirror the
  // primary (last enabled) instance for legacy code paths. The transform
  // fields inside effectSettings are clip-level and are never reset here.
  function syncEffectMirror(clip) {
    if (!clip || clip.kind === "audio") return null;
    const primary = primaryEffectInstance(clip);
    clip.effect = primary ? primary.id : "none";
    if (primary) {
      clip.effectAmount = primary.amount;
      clip.effectSettings = { ...normalizeEffectSettings(clip), start: primary.start, duration: primary.duration };
    }
    return primary;
  }

  // Append-only: adding an instance never modifies any existing instance.
  function addEffectInstance(clip, effectId, kind = "effect", timing = null) {
    if (!clip || clip.kind === "audio" || !EFFECT_IDS.has(effectId) || effectId === "none") return null;
    const stack = normalizeEffectStack(clip);
    const total = Math.max(0.1, clipDuration(clip));
    const start = timing && Number.isFinite(timing.start) ? clamp(timing.start, 0, Math.max(0, total - 0.1), 0) : 0;
    const duration = timing && Number.isFinite(timing.duration)
      ? clamp(timing.duration, 0.1, Math.max(0.1, total - start), Math.max(0.1, total - start))
      : Math.max(0.1, total - start);
    const inst = {
      uid: uid("fx"), id: effectId, kind: kind === "filter" ? "filter" : "effect",
      amount: 1, enabled: true, start, duration,
      order: stack.length, parameters: {},
    };
    stack.push(inst);
    clip.effects = stack;
    syncEffectMirror(clip);
    return inst;
  }

  function clampEffectInstances(clip) {
    if (!clip || clip.kind === "audio") return;
    const total = Math.max(0.1, clipDuration(clip));
    normalizeEffectStack(clip).forEach((inst, idx) => {
      inst.start = clamp(inst.start, 0, Math.max(0, total - 0.1), 0);
      inst.duration = clamp(inst.duration, 0.1, Math.max(0.1, total - inst.start), Math.max(0.1, total - inst.start));
      inst.order = idx;
    });
    syncEffectMirror(clip);
  }

  function selectedEffectInstance(clip) {
    const stack = normalizeEffectStack(clip);
    if (!stack.length) return null;
    return stack.find((e) => e.uid === state.selected?.effectUid) || primaryEffectInstance(clip);
  }

  // Canonical transition instances for the join after a clip. Sources in
  // order: clip.transitions, legacy clip.transition.styles, legacy style.
  function normalizeTransitionInstances(clip) {
    if (!clip || clip.kind === "audio") return [];
    const sharedDuration = clamp(clip.transition?.duration, 0.05, 1.5, 0.45);
    const seen = new Set();
    const list = [];
    const push = (rawId, entry) => {
      const id = String(rawId || "");
      if (!id || id === "cut" || !TRANSITION_IDS.has(id)) return;
      let instUid = String(entry?.uid || "");
      if (!instUid || seen.has(instUid)) instUid = uid("tr");
      seen.add(instUid);
      const duration = clamp(entry?.duration, 0.05, 1.5, sharedDuration);
      list.push({
        uid: instUid, id, enabled: entry?.enabled !== false, duration,
        start: clamp(entry?.start ?? -duration, -duration, -0.05, -duration),
        order: list.length,
        parameters: entry?.parameters && typeof entry.parameters === "object" && !Array.isArray(entry.parameters) ? { ...entry.parameters } : {},
      });
    };
    if (Array.isArray(clip.transitions) && clip.transitions.length) {
      clip.transitions.forEach((entry) => push(typeof entry === "string" ? entry : (entry?.id || entry?.style || entry?.transitionId), typeof entry === "object" && entry ? entry : {}));
    }
    if (!list.length && Array.isArray(clip.transition?.styles)) clip.transition.styles.forEach((s) => push(s, {}));
    if (!list.length) push(clip.transition?.style, {});
    clip.transitions = list;
    return list;
  }

  function syncTransitionMirror(clip) {
    if (!clip || clip.kind === "audio") return null;
    const list = normalizeTransitionInstances(clip);
    const firstEnabled = list.find((t) => t.enabled !== false) || null;
    const duration = firstEnabled ? firstEnabled.duration : clamp(clip.transition?.duration, 0.05, 1.5, 0.45);
    clip.transition = {
      style: firstEnabled ? firstEnabled.id : "cut",
      styles: list.filter((t) => t.enabled !== false).map((t) => t.id),
      duration,
      start: firstEnabled ? firstEnabled.start : -duration,
    };
    return firstEnabled;
  }

  // Append-only: adding a transition touches only this clip's join list.
  function addTransitionInstance(clip, style) {
    if (!clip || clip.kind === "audio" || !TRANSITION_IDS.has(style) || style === "cut") return null;
    const duration = clamp(clip.transition?.duration, 0.05, 1.5, 0.45);
    const list = normalizeTransitionInstances(clip);
    list.push({
      uid: uid("tr"), id: style, enabled: true, duration,
      start: clamp(clip.transition?.start ?? -duration, -duration, -0.05, -duration),
      order: list.length, parameters: {},
    });
    clip.transitions = list;
    syncTransitionMirror(clip);
    return list[list.length - 1];
  }

  // Duplicated/pasted/split clips must never share instance uids.
  function reuidClipInstances(clip) {
    if (!clip || !["video", "image", "audio"].includes(clip.kind)) return;
    if (clip.kind === "audio") return;
    normalizeEffectStack(clip).forEach((inst) => { inst.uid = uid("fx"); });
    normalizeTransitionInstances(clip).forEach((inst) => { inst.uid = uid("tr"); });
  }

  const CSS_LOOK_MAP = {
    "brightness": "brightness(1.15)",
    "contrast": "contrast(1.3)",
    "saturation": "saturate(1.45)",
    "grayscale": "grayscale(1)",
    "sepia": "sepia(0.85)",
    "hue": "hue-rotate(45deg)",
    "invert": "invert(1)",
    "blur": "blur(3px)",
    "sharpen": "contrast(1.14)",
    "emboss": "grayscale(0.6) contrast(1.35)",
    "edge": "contrast(1.5) saturate(1.4)",
    "threshold": "grayscale(1) contrast(2.2)",
    "posterize": "contrast(1.35) saturate(1.2)",
    "glow": "blur(1.2px) brightness(1.1) saturate(1.15)",
    "vignette": "contrast(1.08) brightness(0.94)",
    "vibrance": "saturate(1.38) contrast(1.06)",
    "duotone": "grayscale(1) sepia(0.45) hue-rotate(190deg) saturate(1.5)",
    "solarize": "invert(0.75) contrast(1.4)",
    "glitch": "contrast(1.2) saturate(1.3) hue-rotate(8deg)",
    "zoomblur": "blur(2.2px) contrast(1.08)",
    "motionblur": "blur(1.5px)",
    "bleach": "saturate(0.4) contrast(1.3)",
    "softfocus": "blur(1.4px) brightness(1.03)",
    "neon": "contrast(1.5) saturate(1.7) invert(0.85)",
    "thermal": "hue-rotate(180deg) saturate(2) contrast(1.3)",
    "xray": "grayscale(1) invert(1) contrast(1.3)",
    "exposure": "brightness(1.12)",
    "gamma": "contrast(1.1)",
    "curves": "contrast(1.16)",
    "boxblur": "blur(2.5px)",
    "unsharp": "contrast(1.14)",
    "nightvision": "sepia(1) hue-rotate(70deg) saturate(2)",
    "vhs": "contrast(0.92) saturate(0.8)",
    "oldfilm": "sepia(0.45) contrast(1.1)",
    "kadro_vivid": "saturate(1.4) contrast(1.12) brightness(1.05)",
    "kadro_warm": "sepia(0.25) saturate(1.2) brightness(1.04)",
    "kadro_cool": "hue-rotate(15deg) saturate(0.9) contrast(1.08)",
    "kadro_bw": "grayscale(1) contrast(1.15)",
    "kadro_noir": "grayscale(1) contrast(1.45) brightness(0.9)",
    "kadro_sepia": "sepia(0.85) contrast(1.08)",
    "kadro_vintage": "sepia(0.45) contrast(0.95) brightness(0.95) saturate(0.8)",
    "kadro_cinematic": "contrast(1.2) saturate(0.88) brightness(0.96)",
    "kadro_faded": "contrast(0.82) brightness(1.1) saturate(0.75)",
    "kadro_dramatic": "contrast(1.4) saturate(1.15) brightness(0.92)",
    "kadro_sunset": "sepia(0.35) saturate(1.5) hue-rotate(-15deg)",
    "kadro_neon": "saturate(1.8) contrast(1.25) hue-rotate(-10deg)",
    "kadro_forest": "hue-rotate(45deg) saturate(1.15) contrast(1.05)",
    "kadro_dream": "brightness(1.08) contrast(0.88) saturate(0.85) blur(1px)",
    "kadro_duotone": "grayscale(1) sepia(0.55) hue-rotate(200deg) saturate(1.6)",
    "kadro_fx_blur": "blur(3px)",
    "kadro_fx_fade": "brightness(0.92)",
    "colorkey": "saturate(1.6) contrast(1.1) hue-rotate(-12deg)",
    "chromakey": "saturate(1.5) hue-rotate(8deg)",
    "colortemp": "sepia(0.35) brightness(1.06) saturate(1.1)",
    "fade": "brightness(0.88) contrast(0.85) saturate(0.8)",
    "levels": "contrast(1.22) brightness(1.02)",
    "pencil": "grayscale(1) contrast(1.7) brightness(1.12)",
    "grade": "contrast(1.18) saturate(1.18) brightness(1.02)",
    "whitebalance": "sepia(0.18) brightness(1.04)",
    "autolevels": "contrast(1.28) brightness(1.04) saturate(1.1)",
    "splittone": "sepia(0.4) hue-rotate(185deg) saturate(0.9) contrast(1.05)",
    "clarity": "contrast(1.2) saturate(1.12)",
    "noisereduce": "blur(0.6px) brightness(1.01)",
    "comic": "contrast(1.5) saturate(1.5)",
    "shadow": "brightness(0.94) contrast(1.12)",
    "extrude": "drop-shadow(4px 4px 0 rgba(0,0,0,0.45)) drop-shadow(8px 8px 0 rgba(0,0,0,0.3))",
    "channelmixer": "saturate(1.35) hue-rotate(6deg) contrast(1.08)",
    "colorbalance": "sepia(0.22) hue-rotate(-8deg) saturate(1.15)",
    "colorize": "sepia(0.6) hue-rotate(180deg) saturate(1.6)",
    "gradientmap": "grayscale(0.7) sepia(0.5) hue-rotate(225deg) saturate(1.5)",
    "selectivecolor": "saturate(1.45) contrast(1.1)",
    "infrared": "invert(0.85) hue-rotate(140deg) saturate(1.6)",
    "highpass": "contrast(1.7) brightness(1.05) saturate(0.7)",
    "radialblur": "blur(2px) contrast(1.05)",
    "cartoon": "contrast(1.45) saturate(1.6) brightness(1.05)",
    "palette": "saturate(1.5) contrast(1.15) hue-rotate(-6deg)",
    "crt": "contrast(1.1) saturate(0.95) brightness(1.02)",
    "halation": "blur(1.2px) brightness(1.18) saturate(1.2)",
    "lumakey": "contrast(1.9) brightness(1.08)",
    "spill": "hue-rotate(24deg) saturate(1.15)",
    "calido": "saturate(1.45) brightness(1.1) sepia(0.2)",
    "frio": "hue-rotate(12deg) brightness(1.02) saturate(0.9)",
    "cine": "contrast(1.22) saturate(0.92) sepia(0.18)",
    "dcinelike": "contrast(1.25) saturate(0.85) brightness(0.97)",
    "normalbase": "saturate(1.05)",
    "normalskin": "brightness(1.03) saturate(1.02) sepia(0.06)",
    "amberhaze": "sepia(0.5) brightness(1.08) saturate(1.1)",
    "caramelplum": "sepia(0.45) hue-rotate(255deg) saturate(1.25) brightness(1.02)",
    "polarmint": "hue-rotate(35deg) saturate(1.3) brightness(1.05) contrast(1.05)",
    "cc_amber": "brightness(1.04) contrast(1.06) saturate(1.10) hue-rotate(-10deg) sepia(0.18)",
    "cc_amberglow": "brightness(1.08) contrast(1.06) saturate(1.10) hue-rotate(-10deg) sepia(0.18) blur(0.8px)",
    "cc_amberwarmth": "brightness(1.04) contrast(1.06) saturate(1.10) hue-rotate(-10deg) sepia(0.18)",
    "cc_autumn": "brightness(1.04) contrast(1.06) saturate(1.10) hue-rotate(-10deg) sepia(0.18)",
    "cc_autumnglow": "brightness(1.08) contrast(1.06) saturate(1.10) hue-rotate(-10deg) sepia(0.18) blur(0.8px)",
    "cc_babypink": "brightness(1.07) contrast(0.99) saturate(1.14) hue-rotate(-5deg)",
    "cc_babyblue": "brightness(1.02) contrast(1.07) saturate(1.04) hue-rotate(12deg)",
    "cc_barbie": "brightness(1.07) contrast(0.99) saturate(1.14) hue-rotate(-5deg)",
    "cc_berlin": "brightness(0.99) contrast(1.12) saturate(1.04) hue-rotate(6deg) brightness(0.93)",
    "cc_beverly": "brightness(0.99) contrast(1.12) saturate(1.04) hue-rotate(6deg) brightness(0.93)",
    "cc_blackgold": "contrast(1.22) grayscale(1)",
    "cc_bluehour": "brightness(1.02) contrast(1.07) saturate(1.04) hue-rotate(12deg)",
    "cc_bluesky": "brightness(1.02) contrast(1.07) saturate(1.04) hue-rotate(12deg)",
    "cc_brightlight": "brightness(1.04) contrast(1.16) saturate(1.30)",
    "cc_bronze": "brightness(1.04) contrast(1.06) saturate(1.10) hue-rotate(-10deg) sepia(0.18)",
    "cc_budapest": "brightness(0.99) contrast(1.12) saturate(1.04) hue-rotate(6deg) brightness(0.93)",
    "cc_burgundy": "brightness(1.02) contrast(1.05) saturate(1.07)",
    "cc_agfa400": "brightness(1.02) contrast(0.96) saturate(0.82) sepia(0.38) brightness(0.93)",
    "cc_n80shongkong": "brightness(1.02) contrast(0.96) saturate(0.82) sepia(0.38) brightness(0.93)",
    "cc_n1998": "brightness(1.02) contrast(0.96) saturate(0.82) sepia(0.38) brightness(0.93)",
    "cc_n90sglow": "brightness(1.06) contrast(0.96) saturate(0.82) sepia(0.38) blur(0.8px) brightness(0.93)",
    "cc_n90spop": "brightness(1.04) contrast(1.16) saturate(1.30)",
    "cc_airylight": "brightness(1.09) contrast(0.93) saturate(0.86)",
    "cc_airypink": "brightness(1.07) contrast(0.99) saturate(1.14) hue-rotate(-5deg)",
    "cc_alpinesun": "brightness(1.02) contrast(1.05) saturate(1.07)",
    "cc_amalfivibe": "brightness(1.02) contrast(1.05) saturate(1.07)",
    "cc_aquamarine": "brightness(1.02) contrast(1.05) saturate(1.07)",
    "cc_ashpink": "brightness(1.07) contrast(0.99) saturate(1.14) hue-rotate(-5deg)",
    "cc_azuredream": "brightness(1.02) contrast(1.07) saturate(1.04) hue-rotate(12deg)",
    "cc_beigedusk": "brightness(1.02) contrast(1.05) saturate(1.07)",
    "cc_beigeretro": "brightness(1.02) contrast(0.96) saturate(0.82) sepia(0.38) brightness(0.93)",
    "cc_bluefaded": "brightness(1.02) contrast(1.07) saturate(1.04) hue-rotate(12deg)",
    "cc_bluegrey": "brightness(1.02) contrast(1.07) saturate(1.04) hue-rotate(12deg)",
    "cc_blur2": "brightness(1.02) contrast(1.05) saturate(1.07)",
    "cc_boldbright": "brightness(1.04) contrast(1.16) saturate(1.30)",
    "cc_boldcontrast": "brightness(1.04) contrast(1.16) saturate(1.30)",
    "cc_boldsaturation": "brightness(1.04) contrast(1.16) saturate(1.30)",
    "cc_brightpastel": "brightness(1.04) contrast(1.16) saturate(1.30)",
    "cc_brightenup": "brightness(1.04) contrast(1.16) saturate(1.30)",
    "cc_brownwarmth": "brightness(1.04) contrast(1.06) saturate(1.10) hue-rotate(-10deg) sepia(0.18)",
    "cc_bubblegumterror": "brightness(1.07) contrast(0.99) saturate(1.14) hue-rotate(-5deg)",
    "cc_buttercheese": "brightness(1.02) contrast(1.05) saturate(1.07)",
    "cc_burntcoffeebeans": "brightness(1.02) contrast(1.05) saturate(1.07)",
    "cc_autumnleaves": "brightness(1.04) contrast(1.06) saturate(1.10) hue-rotate(-10deg) sepia(0.18)",
    "cc_bareskin": "brightness(1.02) contrast(1.05) saturate(1.07)",
    "cc_bluemist": "brightness(1.02) contrast(1.07) saturate(1.04) hue-rotate(12deg)",
    "cc_blueportrait": "brightness(1.02) contrast(1.07) saturate(1.04) hue-rotate(12deg)",
    "cc_bronzetan": "brightness(1.04) contrast(1.06) saturate(1.10) hue-rotate(-10deg) sepia(0.18)",
    "cc_camerashake": "contrast(1.06) saturate(1.1)",
    "cc_blurryshake": "blur(0.7px) contrast(1.05)",
    "cc_blueglitch": "contrast(1.22) saturate(1.35) hue-rotate(-14deg)",
    "cc_ghostglitch": "contrast(1.15) saturate(1.2) brightness(0.94)",
    "cc_rgbshake": "saturate(1.45) contrast(1.12)",
    "cc_rgbdistort": "saturate(1.5) contrast(1.18) hue-rotate(6deg)",
    "cc_chromaticshift": "saturate(1.55) contrast(1.1)",
    "cc_chromaticecho": "saturate(1.4) contrast(1.08) brightness(1.03)",
    "cc_vhsglitch": "contrast(0.94) saturate(0.82) brightness(1.02)",
    "cc_vhsnoise": "contrast(0.92) saturate(0.8)",
    "cc_filmgrain": "contrast(1.04) saturate(0.85)",
    "cc_filmburner": "sepia(0.5) contrast(1.12) brightness(1.05)",
    "cc_filmdamage": "sepia(0.45) contrast(1.1) saturate(0.75)",
    "cc_haloblur": "blur(1.8px) brightness(1.06)",
    "cc_haloaura": "blur(1.3px) brightness(1.1) saturate(1.18)",
    "cc_neon": "contrast(1.5) saturate(1.7)",
    "cc_neonflash": "brightness(1.22) contrast(1.4) saturate(1.6)",
    "cc_disco": "brightness(1.18) saturate(1.5) contrast(1.18)",
    "cc_lensflare": "brightness(1.16) contrast(1.08) saturate(1.12)",
    "cc_lensflash": "brightness(1.28) contrast(1.22)",
    "cc_dynamicvignette": "contrast(1.14) brightness(0.88)",
    "cc_coldvignette": "contrast(1.1) brightness(0.9) hue-rotate(10deg)",
    "cc_maxvignette": "contrast(1.18) brightness(0.8)",
    "cc_n3huestrobe": "brightness(1.24) saturate(1.55) hue-rotate(30deg)",
    "cc_colorstrobe": "brightness(1.2) saturate(1.5)",
    "cc_underwaterhaze": "blur(1px) hue-rotate(18deg) saturate(1.1) brightness(1.05)",
    "cc_focusfog": "blur(1.6px) brightness(1.07) saturate(0.9)",
    "cc_bokehboom": "blur(2px) brightness(1.08) saturate(1.2)",
    "cc_dreamylight": "blur(1.2px) brightness(1.12) saturate(1.15)",
    "cc_swirlblur": "blur(1.4px) saturate(1.25) hue-rotate(8deg)",
    "cc_bleachheat": "hue-rotate(150deg) saturate(1.8) contrast(1.25)",
    "cc_bloomwarp": "brightness(1.1) saturate(1.35) blur(0.8px)",
    // Lightweight CSS proxies keep browser preview responsive; export uses FFmpeg filters.
    adaptive_sharpen: "contrast(1.12)",
    deband: "contrast(1.02) saturate(0.99)",
    deflicker: "brightness(1.01) contrast(1.02)",
    nlmeans: "blur(0.35px)",
  };

  // Live preview rendering: every effect instance is rendered in the
  // browser (CSS filter, SVG filter, canvas overlay, or a transform
  // tweak) at its own amount — nothing waits on a background render.
  const SVG_FX_MAP = {
    wave: "cutfx-wave", swirl: "cutfx-swirl", fisheye: "cutfx-fisheye", ripple: "cutfx-ripple",
    barrel: "cutfx-barrel", sphere: "cutfx-sphere", vortex: "cutfx-vortex", polar: "cutfx-polar",
    fracture: "cutfx-fracture", noisedisplace: "cutfx-noisedisplace", oilpaint: "cutfx-oilpaint",
    stainedglass: "cutfx-stainedglass", watercolor: "cutfx-watercolor", directionalblur: "cutfx-directionalblur"
  };
  const FX_CANVAS_IDS = new Set([
    "mosaic", "kaleidoscope", "tile", "pip", "chromatic", "letterbox", "border", "matte",
    "scanlines", "crt", "noise", "grid", "halftone", "dither", "crosshatch", "dotmatrix",
    "newsprint", "lightleak", "gradient", "background", "timecode", "safearea", "rain", "snow",
    "dustmotes", "sparkle", "fire", "smoke", "clouds", "bokeh", "lightrays", "lensflare", "starflare"
  ]);
  const FILTER_IDENTITY = { brightness: 1, contrast: 1, saturate: 1, grayscale: 0, sepia: 0, invert: 0, "hue-rotate": 0, blur: 0, opacity: 0 };
  function scaleCssFilter(str, amount) {
    if (amount >= 0.999) return str;
    let out = "";
    let i = 0;
    while (i < str.length) {
      const m = str.slice(i).match(/^([a-z-]+)\(/);
      if (!m) { i += 1; continue; }
      const name = m[1];
      let depth = 1;
      let j = i + m[0].length;
      const argStart = j;
      while (j < str.length && depth > 0) {
        if (str[j] === "(") depth += 1;
        else if (str[j] === ")") depth -= 1;
        if (depth > 0) j += 1;
      }
      const arg = str.slice(argStart, j);
      if (name === "drop-shadow") {
        out += `drop-shadow(${arg.replace(/-?\d*\.?\d+/g, (n) => String(+(Number(n) * amount).toFixed(2)))})`;
      } else if (name === "url") {
        out += str.slice(i, j + 1);
      } else {
        const num = parseFloat(arg);
        const unit = arg.replace(/^[-0-9.]+/, "");
        const identity = FILTER_IDENTITY[name] ?? 0;
        out += `${name}(${(identity + (num - identity) * amount).toFixed(3)}${unit})`;
      }
      i = j + 1;
      while (i < str.length && str[i] === " ") { out += " "; i += 1; }
    }
    return out.trim();
  }
  function setSvgFxAmount(id, amount) {
    const el = document.getElementById(SVG_FX_MAP[id]);
    if (!el) return;
    const disp = el.querySelector("feDisplacementMap[data-fx-scale]");
    if (disp) disp.setAttribute("scale", String(Math.round(Number(disp.dataset.fxScale || 0) * amount)));
    const blur = el.querySelector("feGaussianBlur[data-fx-std]");
    if (blur) {
      const [x, y] = String(blur.dataset.fxStd || "0 0").split(/\s+/).map(Number);
      blur.setAttribute("stdDeviation", `${(x * amount).toFixed(2)} ${(y * amount).toFixed(2)}`);
    }
  }
  function activeEffectInstances(clip, timed, localTime) {
    const raw = normalizeEffectStack(clip).filter((e) => e.enabled !== false);
    const list = timed ? raw.filter((e) => localTime >= e.start && localTime < e.start + e.duration) : raw;
    const out = list.map((e) => ({ id: e.id, amount: clamp(e.amount, 0, 1, 1) }));
    if (previewTestEffect && previewTestEffect !== "none") out.push({ id: previewTestEffect, amount: 1 });
    return out;
  }
  // Deterministic transition styling from the playhead position: the
  // instance window [boundary+start, boundary+start+duration] eases the
  // outgoing/incoming clip through its family motion. Playback never
  // pauses for this — it is pure style math per frame.
  function transitionStyleAt(time) {
    const visuals = visualClips();
    for (let i = 0; i < visuals.length - 1; i += 1) {
      const prev = visuals[i];
      if (!prev || prev.kind === "audio") continue;
      const list = normalizeTransitionInstances(prev);
      if (!list.length) continue;
      const boundary = visualStart(i) + clipDuration(prev);
      for (const inst of list) {
        if (inst.enabled === false) continue;
        const dur = Math.max(0.01, Number(inst.duration) || 0);
        const w0 = boundary + Number(inst.start);
        if (time < w0 || time >= w0 + dur) continue;
        const p = clamp((time - w0) / dur, 0, 1);
        const pc = clamp(-Number(inst.start) / dur, 0.05, 0.95);
        const seg = p < pc ? p / pc : (p - pc) / (1 - pc);
        const id = String(inst.id || "");
        if (id === "circlecrop" || id === "circleclose") {
          const radius = (id === "circleclose" ? 1 - p : p) * 72;
          return { clipPath: `circle(${radius.toFixed(2)}% at 50% 50%)` };
        }
        if (id === "smoothright") return { clipPath: `inset(0 0 0 ${((1 - p) * 100).toFixed(2)}%)` };
        if (id === "smoothup") return { clipPath: `inset(0 0 ${((1 - p) * 100).toFixed(2)}% 0)` };
        if (id === "smoothdown") return { clipPath: `inset(${((1 - p) * 100).toFixed(2)}% 0 0 0)` };
        if (id === "vertclose") {
          const inset = ((1 - p) * 50).toFixed(2);
          return { clipPath: `inset(0 ${inset}% 0 ${inset}%)` };
        }
        if (/wipetl|wipetr|wipebl|wipebr/.test(id)) {
          const q = (p * 100).toFixed(2);
          const r = ((1 - p) * 100).toFixed(2);
          const polygon = id === "wipetl" ? `0 0, ${q}% 0, 100% 100%, 0 ${q}%`
            : id === "wipetr" ? `100% 0, ${r}% 0, 0 100%, 100% ${q}%`
            : id === "wipebl" ? `0 100%, ${q}% 100%, 100% 0, 0 ${r}%`
            : `100% 100%, ${r}% 100%, 0 0, 100% ${r}%`;
          return { clipPath: `polygon(${polygon})` };
        }
        if (/zoom|radial|distance|squeeze|swirl|pinwheel/.test(id)) return { transform: `scale(${(p < pc ? 1 + 0.18 * seg : 1.28 - 0.28 * seg).toFixed(3)})` };
        if (/slide|cover|reveal|swap|directional/.test(id)) return { transform: `translateX(${((p < pc ? -38 * seg : 38 - 38 * seg)).toFixed(2)}%)` };
        if (/wipe|smooth|slice|wind|blinds|pan/.test(id)) return { clipPath: `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0)` };
        if (/blur|hblur/.test(id)) return { blurPx: 9 * Math.sin(Math.PI * p) };
        return { opacityMul: p < pc ? 1 - 0.75 * seg : 0.25 + 0.75 * seg };
      }
    }
    return null;
  }
  function applyLivePreviewStyle() {
    const video = $("cutPreview");
    const img = $("cutPreviewImg");
    if (!video || !state.project) return;
    const playing = liveState.playing || (Boolean(video.src) && !video.paused && !video.ended);
    const selected = selectedItem();
    const isClipFocus = ["clip", "look-seg", "transition"].includes(state.selected?.kind);
    const clip = playing ? visualAt(state.playhead) : (selected && selected.kind !== "audio" && isClipFocus ? selected : visualAt(state.playhead));
    state.liveFx = { canvas: [], svg: [] };
    if (!clip) {
      for (const el of [video, img]) { if (el) { el.style.filter = ""; el.style.transform = ""; el.style.opacity = ""; el.style.clipPath = ""; } }
      return;
    }
    const settings = normalizeEffectSettings(clip);
    const filters = [];
    const b = 1 + clamp(clip.brightness, -0.5, 0.5, 0);
    const c = clamp(clip.contrast, 0.5, 2, 1);
    const s = clamp(clip.saturation, 0, 3, 1);
    if (b !== 1) filters.push(`brightness(${b.toFixed(2)})`);
    if (c !== 1) filters.push(`contrast(${c.toFixed(2)})`);
    if (s !== 1) filters.push(`saturate(${s.toFixed(2)})`);
    const visuals = visualClips();
    const clipIndex = visuals.indexOf(clip);
    const localTime = clipIndex >= 0 ? state.playhead - visualStart(clipIndex) : -1;
    const atPlayhead = clipIndex >= 0 && localTime >= 0 && localTime < clipDuration(clip) + 0.001;
    const instances = activeEffectInstances(clip, atPlayhead, localTime);
    let flip = 1;
    let skewDeg = 0;
    let stretchX = 1;
    let stretchY = 1;
    let perspective = false;
    for (const inst of instances) {
      if (CSS_LOOK_MAP[inst.id]) filters.push(scaleCssFilter(CSS_LOOK_MAP[inst.id], inst.amount));
      else if (SVG_FX_MAP[inst.id]) { filters.push(`url(#${SVG_FX_MAP[inst.id]})`); state.liveFx.svg.push(inst); setSvgFxAmount(inst.id, inst.amount); }
      else if (FX_CANVAS_IDS.has(inst.id)) state.liveFx.canvas.push(inst);
      else if (inst.id === "mirror") flip *= -1;
      else if (inst.id === "skew") skewDeg += 8 * inst.amount;
      else if (inst.id === "stretch") { stretchX += 0.28 * inst.amount; stretchY -= 0.16 * inst.amount; }
      else if (inst.id === "perspective") perspective = true;
    }
    const tr = transitionStyleAt(state.playhead);
    if (tr?.blurPx > 0) filters.push(`blur(${tr.blurPx.toFixed(1)}px)`);
    const tx = (clamp(settings.x, -0.5, 0.5, 0) * 100).toFixed(2);
    const ty = (clamp(settings.y, -0.5, 0.5, 0) * 100).toFixed(2);
    const sc = clamp(settings.scale, 0.25, 3, 1).toFixed(3);
    const rot = clamp(settings.rotation, -180, 180, 0).toFixed(1);
    let transform = `translate(${tx}%, ${ty}%) scale(${sc}) rotate(${rot}deg)`;
    if (flip < 0) transform += " scaleX(-1)";
    if (skewDeg) transform += ` skewX(${skewDeg.toFixed(1)}deg)`;
    if (stretchX !== 1 || stretchY !== 1) transform += ` scale(${stretchX.toFixed(3)}, ${stretchY.toFixed(3)})`;
    if (perspective) transform += " perspective(700px) rotateX(16deg)";
    if (tr?.transform) transform += ` ${tr.transform}`;
    const opacity = clamp(settings.opacity, 0, 1, 1) * (tr?.opacityMul ?? 1);
    for (const el of [video, img]) {
      if (!el) continue;
      el.style.filter = filters.join(" ");
      el.style.transform = transform;
      el.style.opacity = String(opacity);
      el.style.clipPath = tr?.clipPath || "";
    }
    if (img) img.style.objectFit = clip.fit === "cover" ? "cover" : clip.fit === "stretch" ? "fill" : "contain";
  }

  function renderCanvasOverlay() {
    const overlay = $("cutCanvasOverlay");
    const box = $("cutTransformBox");
    const label = $("cutTransformLabel");
    const video = $("cutPreview");
    if (!overlay || !box || !video) return;
    const item = selectedItem();
    const w = video.clientWidth;
    const h = video.clientHeight;
    if (!item || item.kind === "audio" || state.selected?.kind === "look" || !w || !h) {
      overlay.classList.add("hidden");
      return;
    }
    overlay.style.left = `${video.offsetLeft}px`;
    overlay.style.top = `${video.offsetTop}px`;
    overlay.style.width = `${w}px`;
    overlay.style.height = `${h}px`;
    if (state.selected.kind === "text") {
      const cx = clamp(item.x ?? 0.5, 0.05, 0.95, 0.5);
      const cy = clamp(item.y ?? (item.position === "top" ? 0.18 : item.position === "bottom" ? 0.82 : 0.5), 0.05, 0.95, 0.5);
      const sizeRatio = clamp(item.size, 12, 160, 42) / Math.max(320, state.project.height || 720);
      const bw = clamp(w * Math.max(0.24, Math.min(0.86, (String(item.text || "TEXT").length * sizeRatio * 0.85) + 0.12)), 76, w * 0.92);
      const bh = clamp(h * Math.max(0.11, sizeRatio * 1.9), 34, h * 0.6);
      box.style.left = `${cx * w - bw / 2}px`;
      box.style.top = `${cy * h - bh / 2}px`;
      box.style.width = `${bw}px`;
      box.style.height = `${bh}px`;
      if (label) label.textContent = `TEXT · ${Math.round(num(item.size, 42))}px`;
      overlay.classList.remove("hidden");
      return;
    }
    const settings = normalizeEffectSettings(item);
    const scale = clamp(settings.scale, 0.25, 3, 1);
    const bw = Math.max(48, w * scale);
    const bh = Math.max(36, h * scale);
    const cx = 0.5 + clamp(settings.x, -0.5, 0.5, 0);
    const cy = 0.5 + clamp(settings.y, -0.5, 0.5, 0);
    box.style.left = `${cx * w - bw / 2}px`;
    box.style.top = `${cy * h - bh / 2}px`;
    box.style.width = `${bw}px`;
    box.style.height = `${bh}px`;
    if (label) label.textContent = `${item.kind === "image" ? "IMAGE" : "VIDEO"} · ${Math.round(scale * 100)}%`;
    overlay.classList.remove("hidden");
  }

  function updatePreviewEmpty() {
    const hasVisual = visualClips().length > 0;
    const hasAudio = audioClips().length > 0;
    const hasLook = detachedLooks().length > 0;
    const empty = $("cutPreviewEmpty");
    empty.querySelector("b").textContent = hasVisual ? "DROP IN A STORY" : hasLook ? "LOOK ONLY" : "AUDIO ONLY";
    empty.querySelector("span").textContent = hasVisual ? "Import media to start your edit." : hasLook ? "Attach this look to a video or image clip." : "Play the black preview to audition the finished mix.";
    empty.classList.toggle("hidden", Boolean(state.previewUrl) && (hasVisual || hasAudio));
    if (!hasVisual && !hasAudio) {
      stopLivePlayback();
      liveState.clipId = "";
      liveState.audioId = "";
      state.previewUrl = "";
      const v = $("cutPreview");
      v.pause();
      delete v.dataset.liveSrc;
      v.removeAttribute("src");
      v.load();
      const a = $("cutAudioPreview");
      if (a) { a.pause(); a.removeAttribute("src"); a.load(); }
      const im = $("cutPreviewImg");
      if (im) { im.classList.add("hidden"); im.removeAttribute("src"); }
    }
  }

  // Live playback engine: the preview plays the ORIGINAL clip files
  // natively and maps the playhead between timeline and media time.
  // Effects, filters, transitions, text and the audio lane are all
  // applied in the browser per frame — nothing is rendered in the
  // background, so edits and playback never wait or freeze.
  const liveState = { playing: false, raf: 0, lastTs: 0, clipId: "", audioId: "", loadedUrl: "", pendingSeek: null };
  function mediaUrlFor(path) {
    const p = String(path || "");
    if (!p) return "";
    if (window.capriCut?.mediaUrl) return window.capriCut.mediaUrl(p);
    return p;
  }
  function clipSpeed(clip) { return clamp(clip?.speed, 0.25, 4, 1); }
  function clipMediaTime(clip, index, time) {
    const start = visualStart(index);
    const local = clamp(time - start, 0, clipDuration(clip));
    const speed = clipSpeed(clip);
    const srcStart = num(clip.sourceStart, 0);
    if (clip.reverse) return srcStart + Math.max(0, num(clip.duration, 5) - local * speed);
    return srcStart + local * speed;
  }
  function seekPreviewVideo(mediaTime) {
    const video = $("cutPreview");
    liveState.pendingSeek = mediaTime;
    if (video.readyState >= 1) {
      try { video.currentTime = mediaTime; } catch { /* not ready yet */ }
      liveState.pendingSeek = null;
    }
  }
  $("cutPreview")?.addEventListener("loadedmetadata", () => {
    if (liveState.pendingSeek === null) return;
    const video = $("cutPreview");
    try { video.currentTime = liveState.pendingSeek; } catch { /* ignore */ }
    liveState.pendingSeek = null;
    renderCanvasOverlay();
  });
  function loadLiveClip(clip, index, time, autoplay) {
    const video = $("cutPreview");
    const img = $("cutPreviewImg");
    const url = mediaUrlFor(clip.path);
    const media = clipMediaTime(clip, index, time);
    liveState.clipId = clip.id;
    liveState.loadedUrl = url;
    state.previewUrl = url;
    video.volume = clip.muted ? 0 : clamp(num(clip.volume, 1), 0, 1, 1);
    if (clip.kind === "image") {
      if (img) { img.src = url; img.classList.remove("hidden"); }
      video.classList.add("hidden");
      video.pause();
    } else {
      if (img) img.classList.add("hidden");
      video.classList.remove("hidden");
      if (video.dataset.liveSrc !== url) { video.dataset.liveSrc = url; video.src = url; }
      video.playbackRate = clipSpeed(clip);
      seekPreviewVideo(media);
      if (autoplay && !clip.reverse) video.play().catch(() => {});
      else video.pause();
    }
    updatePreviewEmpty();
  }
  function syncLivePreview() {
    if (!state.project) return;
    $("cutRenderState")?.classList.add("hidden");
    const visuals = visualClips();
    if (!visuals.length) {
      stopLivePlayback();
      liveState.clipId = "";
      state.liveFx = { canvas: [], svg: [] };
      const img = $("cutPreviewImg");
      if (img) { img.classList.add("hidden"); img.removeAttribute("src"); }
      syncLiveAudio(false);
      syncOverlays();
      drawLiveFxOverlay();
      updateTextLayer();
      updatePreviewEmpty();
      return;
    }
    const clip = visualAt(state.playhead);
    const index = clip ? visuals.indexOf(clip) : -1;
    if (clip && clip.id !== liveState.clipId) {
      loadLiveClip(clip, index, state.playhead, liveState.playing);
    } else if (clip && clip.kind !== "image") {
      const video = $("cutPreview");
      video.volume = clip.muted ? 0 : clamp(num(clip.volume, 1), 0, 1, 1);
      const liveSpeed = clipSpeed(clip);
      if (Math.abs((video.playbackRate || 1) - liveSpeed) > 0.001) video.playbackRate = liveSpeed;
      const media = clipMediaTime(clip, index, state.playhead);
      if (Math.abs((video.currentTime || 0) - media) > 0.12) seekPreviewVideo(media);
      if (liveState.playing && !clip.reverse && video.paused) video.play().catch(() => {});
      if (!liveState.playing) video.pause();
    }
    const baseHidden = trackState(0).hidden;
    for (const el of [$("cutPreview"), $("cutPreviewImg")]) if (el) el.style.visibility = baseHidden ? "hidden" : "";
    syncLiveAudio(liveState.playing);
    applyLivePreviewStyle();
    syncOverlays();
    drawLiveFxOverlay();
    updateTextLayer();
    updatePreviewEmpty();
  }
  function syncLiveAudio(playing) {
    const el = $("cutAudioPreview");
    if (!el || !state.project) return;
    const t = state.playhead;
    const ac = audioClips().find((c) => t >= num(c.start, 0) && t < num(c.start, 0) + clipDuration(c));
    if (!ac) { el.pause(); liveState.audioId = ""; return; }
    const speed = clipSpeed(ac);
    const media = num(ac.sourceStart, 0) + (t - num(ac.start, 0)) * speed;
    el.volume = ac.muted ? 0 : clamp(num(ac.volume, 1), 0, 1, 1);
    if (liveState.audioId !== ac.id) {
      liveState.audioId = ac.id;
      el.src = mediaUrlFor(ac.path);
      el.playbackRate = speed;
      try { el.currentTime = media; } catch { /* metadata pending */
        el.addEventListener("loadedmetadata", () => { try { el.currentTime = media; } catch { /* ignore */ } }, { once: true });
      }
    } else if (Math.abs((el.playbackRate || 1) - speed) > 0.001) {
      el.playbackRate = speed;
      try { el.currentTime = media; } catch { /* metadata pending */ }
    } else if (Math.abs((el.currentTime || 0) - media) > 0.3) {
      try { el.currentTime = media; } catch { /* ignore */ }
    }
    if (playing && !ac.reverse) { if (el.paused) el.play().catch(() => {}); }
    else el.pause();
  }
  function pauseLiveMedia() {
    $("cutPreview")?.pause();
    $("cutAudioPreview")?.pause();
  }
  function stopLivePlayback() {
    liveState.playing = false;
    if (liveState.raf) cancelAnimationFrame(liveState.raf);
    liveState.raf = 0;
    pauseLiveMedia();
    renderPlayhead();
  }
  function startLivePlayback() {
    if (!state.project || (!visualClips().length && !audioClips().length)) return;
    if (state.playhead >= projectDuration() - 0.01) state.playhead = 0;
    syncLivePreview();
    const visuals = visualClips();
    const clip = visuals.length ? visualAt(state.playhead) : null;
    if (clip && clip.id !== liveState.clipId) loadLiveClip(clip, visuals.indexOf(clip), state.playhead, false);
    liveState.playing = true;
    if (clip && clip.kind !== "image" && !clip.reverse) $("cutPreview").play().catch(() => {});
    syncLiveAudio(true);
    liveState.lastTs = 0;
    if (liveState.raf) cancelAnimationFrame(liveState.raf);
    liveState.raf = requestAnimationFrame(engineTick);
    renderPlayhead();
  }
  function resumeLivePlayback() {
    if (!liveState.playing) { startLivePlayback(); return; }
    syncLivePreview();
  }
  function engineTick(ts) {
    if (!liveState.playing) { liveState.raf = 0; return; }
    if (!liveState.lastTs) liveState.lastTs = ts;
    const dt = clamp((ts - liveState.lastTs) / 1000, 0, 0.1);
    liveState.lastTs = ts;
    const scrubbing = document.body.classList.contains("cut-scrubbing");
    const visuals = visualClips();
    const clip = visuals.length ? visualAt(state.playhead) : null;
    if (!clip) {
      syncLiveAudio(true);
      renderPlayhead();
      liveState.raf = requestAnimationFrame(engineTick);
      return;
    }
    const index = visuals.indexOf(clip);
    const start = visualStart(index);
    const end = start + clipDuration(clip);
    if (clip.id !== liveState.clipId) {
      loadLiveClip(clip, index, state.playhead, true);
      if (clip.kind !== "image" && !clip.reverse) $("cutPreview").play().catch(() => {});
    } else if (clip.kind === "image") {
      if (!scrubbing) state.playhead += dt;
    } else if (clip.reverse) {
      if (!scrubbing) {
        state.playhead += dt;
        seekPreviewVideo(clipMediaTime(clip, index, state.playhead));
      }
    } else {
      const video = $("cutPreview");
      if (liveState.pendingSeek === null && video.readyState >= 1 && Number.isFinite(video.currentTime)) {
        state.playhead = start + (video.currentTime - num(clip.sourceStart, 0)) / clipSpeed(clip);
      }
      if (!scrubbing && video.paused && !video.ended && video.readyState >= 1 && ts - (liveState._playTry || 0) > 400) {
        liveState._playTry = ts;
        video.play().catch(() => {});
      }
      if (video.ended) state.playhead = end;
    }
    if (!scrubbing && state.playhead >= end - 0.001) {
      const next = visuals[index + 1];
      if (next) {
        state.playhead = Math.max(visualStart(index + 1), state.playhead);
        loadLiveClip(next, index + 1, state.playhead, true);
        if (next.kind !== "image" && !next.reverse) $("cutPreview").play().catch(() => {});
      } else {
        state.playhead = projectDuration();
        stopLivePlayback();
        renderActiveLook();
        applyLivePreviewStyle();
        drawLiveFxOverlay();
        updateTextLayer();
        return;
      }
    }
    state.playhead = clamp(state.playhead, 0, projectDuration());
    syncLiveAudio(true);
    renderPlayhead();
    renderActiveLook();
    applyLivePreviewStyle();
    drawLiveFxOverlay();
    updateTextLayer();
    liveState.raf = requestAnimationFrame(engineTick);
  }
  function schedulePreview() { syncLivePreview(); }
  function renderPreview() { syncLivePreview(); }
  let fxNoiseTile = null;
  let fxTmpCanvas = null;
  function fxRand(i, salt) { const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return x - Math.floor(x); }
  function fxMediaReady(mediaEl) {
    if (!mediaEl) return false;
    if (mediaEl.tagName === "IMG") return mediaEl.complete && mediaEl.naturalWidth > 0;
    return mediaEl.readyState >= 2;
  }
  function drawLiveFxOverlay() {
    const canvas = $("cutFxCanvas");
    const stack = document.querySelector(".cut-preview-stack");
    if (!canvas || !stack || !state.project) return;
    const list = state.liveFx?.canvas || [];
    if (!list.length) { canvas.classList.add("hidden"); return; }
    const w = stack.clientWidth;
    const h = stack.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    const imgEl = $("cutPreviewImg");
    const mediaEl = imgEl && !imgEl.classList.contains("hidden") ? imgEl : $("cutPreview");
    for (const inst of list) {
      ctx.save();
      ctx.globalAlpha = clamp(inst.amount, 0, 1, 1);
      paintLiveFx(ctx, inst.id, w, h, state.playhead, mediaEl);
      ctx.restore();
    }
    canvas.classList.remove("hidden");
  }
  function paintLiveFx(ctx, id, w, h, t, mediaEl) {
    const a = ctx.globalAlpha;
    switch (id) {
      case "mosaic": {
        if (!fxMediaReady(mediaEl)) return;
        const cell = Math.max(6, Math.round(18 * a));
        if (!fxTmpCanvas) fxTmpCanvas = document.createElement("canvas");
        const cols = Math.max(2, Math.round(w / cell));
        const rows = Math.max(2, Math.round(h / cell));
        fxTmpCanvas.width = cols; fxTmpCanvas.height = rows;
        const tctx = fxTmpCanvas.getContext("2d");
        tctx.clearRect(0, 0, cols, rows);
        tctx.drawImage(mediaEl, 0, 0, cols, rows);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(fxTmpCanvas, 0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
        return;
      }
      case "kaleidoscope": case "tile": {
        if (!fxMediaReady(mediaEl)) return;
        const qw = w / 2; const qh = h / 2;
        ctx.drawImage(mediaEl, 0, 0, qw, qh);
        ctx.save(); ctx.translate(w, 0); ctx.scale(-1, 1); ctx.drawImage(mediaEl, 0, 0, qw, qh); ctx.restore();
        ctx.save(); ctx.translate(0, h); ctx.scale(1, -1); ctx.drawImage(mediaEl, 0, 0, qw, qh); ctx.restore();
        ctx.save(); ctx.translate(w, h); ctx.scale(-1, -1); ctx.drawImage(mediaEl, 0, 0, qw, qh); ctx.restore();
        return;
      }
      case "pip": {
        if (!fxMediaReady(mediaEl)) return;
        const pw = w * 0.3; const ph = h * 0.3;
        ctx.drawImage(mediaEl, w - pw - 14, h - ph - 14, pw, ph);
        ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 3;
        ctx.strokeRect(w - pw - 14, h - ph - 14, pw, ph);
        return;
      }
      case "chromatic": {
        if (!fxMediaReady(mediaEl)) return;
        const off = Math.round(7 * a);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = a * 0.55;
        ctx.filter = "sepia(1) saturate(5) hue-rotate(-50deg)";
        ctx.drawImage(mediaEl, -off, 0, w, h);
        ctx.filter = "sepia(1) saturate(5) hue-rotate(130deg)";
        ctx.drawImage(mediaEl, off, 0, w, h);
        ctx.filter = "none";
        ctx.globalCompositeOperation = "source-over";
        return;
      }
      case "letterbox": {
        const bar = h * 0.12 * a;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, w, bar);
        ctx.fillRect(0, h - bar, w, bar);
        return;
      }
      case "border": {
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = Math.max(3, h * 0.02 * a);
        ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2);
        return;
      }
      case "matte": {
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 3;
        ctx.strokeRect(20, 20, w - 40, h - 40);
        ctx.strokeRect(34, 34, w - 68, h - 68);
        return;
      }
      case "scanlines": case "crt": {
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        const step = id === "crt" ? 3 : 4;
        for (let y = 0; y < h; y += step) ctx.fillRect(0, y, w, 1);
        if (id === "crt") { ctx.fillStyle = "rgba(120,255,170,0.05)"; ctx.fillRect(0, 0, w, h); }
        return;
      }
      case "noise": {
        if (!fxNoiseTile) {
          fxNoiseTile = document.createElement("canvas");
          fxNoiseTile.width = 140; fxNoiseTile.height = 140;
          const nctx = fxNoiseTile.getContext("2d");
          const imgData = nctx.createImageData(140, 140);
          for (let i = 0; i < imgData.data.length; i += 4) {
            const v = Math.floor(Math.random() * 255);
            imgData.data[i] = v; imgData.data[i + 1] = v; imgData.data[i + 2] = v; imgData.data[i + 3] = 255;
          }
          nctx.putImageData(imgData, 0, 0);
        }
        const frame = Math.floor(t * 12);
        const ox = (frame * 53) % 140;
        const oy = (frame * 97) % 140;
        ctx.globalCompositeOperation = "overlay";
        ctx.globalAlpha = a * 0.5;
        ctx.save();
        ctx.translate(-ox, -oy);
        ctx.fillStyle = ctx.createPattern(fxNoiseTile, "repeat");
        ctx.fillRect(0, 0, w + 140, h + 140);
        ctx.restore();
        ctx.globalCompositeOperation = "source-over";
        return;
      }
      case "grid": {
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = w / 8; x < w; x += w / 8) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
        for (let y = h / 8; y < h; y += h / 8) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
        ctx.stroke();
        return;
      }
      case "safearea": {
        ctx.strokeStyle = "rgba(255,255,255,0.65)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
        ctx.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
        ctx.setLineDash([]);
        return;
      }
      case "halftone": case "newsprint": case "dotmatrix": {
        const spacing = id === "newsprint" ? 7 : id === "dotmatrix" ? 12 : 10;
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        for (let row = 0, y = spacing / 2; y < h; y += spacing, row += 1) {
          for (let x = spacing / 2 + (row % 2 ? spacing / 2 : 0); x < w; x += spacing) {
            ctx.beginPath(); ctx.arc(x, y, spacing * 0.28, 0, Math.PI * 2); ctx.fill();
          }
        }
        return;
      }
      case "dither": {
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        const c = 6;
        for (let y = 0; y < h / c; y += 1) for (let x = 0; x < w / c; x += 1) {
          if ((x + y) % 2 === 0) ctx.fillRect(x * c, y * c, c, c);
        }
        return;
      }
      case "crosshatch": {
        ctx.strokeStyle = "rgba(0,0,0,0.28)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = -h; x < w; x += 8) { ctx.moveTo(x, 0); ctx.lineTo(x + h, h); }
        for (let x = 0; x < w + h; x += 8) { ctx.moveTo(x, 0); ctx.lineTo(x - h, h); }
        ctx.stroke();
        return;
      }
      case "lightleak": {
        const g1 = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.75);
        g1.addColorStop(0, "rgba(255,140,40,0.55)");
        g1.addColorStop(1, "rgba(255,140,40,0)");
        ctx.fillStyle = g1; ctx.fillRect(0, 0, w, h);
        const g2 = ctx.createRadialGradient(w, h * 0.75, 0, w, h * 0.75, w * 0.6);
        g2.addColorStop(0, "rgba(255,60,110,0.4)");
        g2.addColorStop(1, "rgba(255,60,110,0)");
        ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);
        return;
      }
      case "gradient": {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "rgba(88,28,135,0.5)");
        g.addColorStop(1, "rgba(88,28,135,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        return;
      }
      case "background": {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.75);
        g.addColorStop(0, "rgba(255,255,255,0.16)");
        g.addColorStop(0.75, "rgba(0,0,0,0)");
        g.addColorStop(1, "rgba(0,0,0,0.4)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        return;
      }
      case "timecode": {
        const fr = Math.floor((t % 1) * 24);
        const sec = Math.floor(t);
        const label = `${String(Math.floor(sec / 3600)).padStart(2, "0")}:${String(Math.floor(sec / 60) % 60).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}:${String(fr).padStart(2, "0")}`;
        ctx.font = "600 13px 'Share Tech Mono', monospace";
        const tw = ctx.measureText(label).width + 14;
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.fillRect(w - tw - 10, h - 30, tw, 22);
        ctx.fillStyle = "#fff";
        ctx.fillText(label, w - tw - 3, h - 14);
        return;
      }
      case "rain": {
        ctx.strokeStyle = "rgba(175,205,255,0.5)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < 90; i += 1) {
          const x = fxRand(i, 1) * w;
          const y = ((fxRand(i, 2) * h + t * (520 + fxRand(i, 3) * 260)) % (h + 30)) - 15;
          const len = 12 + fxRand(i, 4) * 12;
          ctx.moveTo(x, y);
          ctx.lineTo(x + 3, y + len);
        }
        ctx.stroke();
        return;
      }
      case "snow": {
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        for (let i = 0; i < 80; i += 1) {
          const x = (fxRand(i, 5) * w + Math.sin(t * 0.8 + i) * 14 + w) % w;
          const y = (fxRand(i, 6) * h + t * (26 + fxRand(i, 7) * 34)) % h;
          ctx.beginPath(); ctx.arc(x, y, 1 + fxRand(i, 8) * 2.2, 0, Math.PI * 2); ctx.fill();
        }
        return;
      }
      case "dustmotes": {
        ctx.fillStyle = "rgba(255,240,200,0.35)";
        for (let i = 0; i < 50; i += 1) {
          const x = (fxRand(i, 11) * w + Math.sin(t * 0.3 + i * 1.7) * 22 + w) % w;
          const y = (fxRand(i, 12) * h + Math.cos(t * 0.22 + i) * 16 + h) % h;
          ctx.beginPath(); ctx.arc(x, y, 0.8 + fxRand(i, 13) * 1.6, 0, Math.PI * 2); ctx.fill();
        }
        return;
      }
      case "sparkle": {
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 26; i += 1) {
          const x = fxRand(i, 21) * w;
          const y = fxRand(i, 22) * h;
          const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + i * 1.31));
          const r = (3 + fxRand(i, 23) * 7) * twinkle;
          ctx.globalAlpha = a * twinkle;
          ctx.beginPath();
          ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
          ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
          ctx.stroke();
        }
        return;
      }
      case "bokeh": {
        for (let i = 0; i < 14; i += 1) {
          const x = fxRand(i, 31) * w;
          const y = fxRand(i, 32) * h;
          const r = 18 + fxRand(i, 33) * 46;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, "rgba(255,255,255,0.16)");
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
        return;
      }
      case "fire": {
        for (let i = 0; i < 42; i += 1) {
          const rise = (fxRand(i, 41) * h * 0.6 + t * (90 + fxRand(i, 42) * 80)) % (h * 0.6);
          const y = h - rise;
          const x = w / 2 + (fxRand(i, 43) - 0.5) * w * 0.55 + Math.sin(t * 3 + i) * 10;
          const r = Math.max(1.5, (1 - rise / (h * 0.6)) * (10 + fxRand(i, 44) * 16));
          ctx.fillStyle = rise < h * 0.2 ? "rgba(255,200,60,0.75)" : "rgba(255,110,30,0.55)";
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
        return;
      }
      case "smoke": {
        for (let i = 0; i < 12; i += 1) {
          const rise = (fxRand(i, 51) * h + t * 40) % h;
          const x = fxRand(i, 52) * w + Math.sin(t * 0.5 + i) * 18;
          const y = h - rise;
          const r = 30 + fxRand(i, 53) * 60 + rise * 0.12;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, "rgba(180,180,180,0.14)");
          g.addColorStop(1, "rgba(180,180,180,0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
        return;
      }
      case "clouds": {
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        for (let i = 0; i < 6; i += 1) {
          const x = ((fxRand(i, 61) * w + t * (12 + fxRand(i, 62) * 16)) % (w + 260)) - 130;
          const y = fxRand(i, 63) * h * 0.55 + 20;
          const r = 34 + fxRand(i, 64) * 50;
          ctx.beginPath();
          ctx.ellipse(x, y, r * 1.7, r * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(x + r * 0.8, y + 6, r * 1.2, r * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }
      case "lightrays": {
        ctx.fillStyle = "rgba(255,240,190,0.10)";
        for (let i = 0; i < 3; i += 1) {
          const base = 0.25 + i * 0.34 + Math.sin(t * 0.4 + i) * 0.03;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(w * Math.cos(base) * 1.4, h * Math.sin(base) * 1.4);
          ctx.lineTo(w * Math.cos(base + 0.16) * 1.4, h * Math.sin(base + 0.16) * 1.4);
          ctx.closePath();
          ctx.fill();
        }
        return;
      }
      case "lensflare": {
        const cx = w * 0.68; const cy = h * 0.32;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.22);
        g.addColorStop(0, "rgba(190,220,255,0.5)");
        g.addColorStop(1, "rgba(190,220,255,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "rgba(160,200,255,0.35)";
        for (let i = 0; i < 4; i += 1) {
          const fx2 = cx - (cx - w * 0.1) * (i + 1) * 0.28;
          const fy2 = cy - (cy - h * 0.08) * (i + 1) * 0.28;
          ctx.beginPath(); ctx.arc(fx2, fy2, 5 + i * 3, 0, Math.PI * 2); ctx.fill();
        }
        return;
      }
      case "starflare": {
        const cx = w * 0.72; const cy = h * 0.28;
        const pulse = 0.75 + 0.25 * Math.sin(t * 1.6);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.16 * pulse);
        g.addColorStop(0, "rgba(255,255,255,0.55)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.2 * pulse, cy); ctx.lineTo(cx + w * 0.2 * pulse, cy);
        ctx.moveTo(cx, cy - h * 0.3 * pulse); ctx.lineTo(cx, cy + h * 0.3 * pulse);
        ctx.stroke();
        return;
      }
      default: return;
    }
  }
  function updateTextLayer() {
    const layer = $("cutTextLayer");
    const span = $("cutTextSpan");
    if (!layer || !span || !state.project) return;
    const t = state.playhead;
    const item = trackState("text").hidden ? null : (state.project.texts || []).find((x) => t >= num(x.start, 0) && t < num(x.start, 0) + Math.max(0.1, num(x.duration, 1)));
    if (!item) { layer.classList.add("hidden"); return; }
    const stack = document.querySelector(".cut-preview-stack");
    const h = stack?.clientHeight || 720;
    const scale = h / Math.max(180, num(state.project.height, 720));
    const local = t - num(item.start, 0);
    const dur = Math.max(0.1, num(item.duration, 1));
    const lp = clamp(local / dur, 0, 1);
    let text = String(item.text || "");
    let dx = 0; let dy = 0; let sc2 = 1;
    let op = clamp(item.opacity ?? 1, 0, 1, 1);
    const fadeIn = clamp(local / 0.3, 0, 1);
    const fadeOut = clamp((dur - local) / 0.3, 0, 1);
    op *= Math.min(fadeIn, fadeOut, 1);
    switch (item.animation) {
      case "rise": dy = (1 - fadeIn) * 24; break;
      case "slide": dx = (1 - fadeIn) * 70; break;
      case "pop": sc2 = 0.6 + 0.4 * fadeIn; break;
      case "pulse": sc2 = 1 + 0.05 * Math.sin(t * 6); break;
      case "shake": dx = Math.sin(t * 40) * 3 * (1 - lp); break;
      case "typewriter": text = text.slice(0, Math.max(1, Math.round(text.length * lp))); break;
      default: break;
    }
    span.textContent = text;
    span.style.left = `${clamp(item.x ?? 0.5, 0, 1) * 100}%`;
    span.style.top = `${clamp(item.y ?? (item.position === "top" ? 0.18 : item.position === "bottom" ? 0.82 : 0.5), 0, 1) * 100}%`;
    span.style.fontSize = `${Math.max(8, num(item.size, 42) * scale)}px`;
    span.style.fontFamily = item.font || "Arial Black, sans-serif";
    span.style.fontWeight = item.bold === false ? "400" : "700";
    span.style.fontStyle = item.italic ? "italic" : "normal";
    span.style.color = item.color || "#ffffff";
    span.style.webkitTextStroke = `${Math.max(0, num(item.outline, 1) * scale)}px ${item.outlineColor || "#000000"}`;
    span.style.textShadow = num(item.shadow, 0) > 0 ? `${num(item.shadow, 1) * scale}px ${num(item.shadow, 1) * scale}px 0 rgba(0,0,0,0.85)` : "none";
    span.style.background = num(item.backgroundAlpha, 0) > 0 ? `rgba(0,0,0,${clamp(item.backgroundAlpha, 0, 1, 0)})` : "transparent";
    span.style.padding = num(item.backgroundAlpha, 0) > 0 ? `${Math.round(6 * scale)}px ${Math.round(12 * scale)}px` : "0";
    span.style.opacity = String(op);
    span.style.transform = `translate(-50%, -50%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${sc2.toFixed(3)})`;
    layer.classList.remove("hidden");
  }

  function select(kind, id) {
    clearMultiSelection();
    state.selected = findItem(id, kind) ? { kind, id } : null;
    renderAll();
  }

  function renderRatioMenu() {
    const menu = $("cutRatioMenu");
    if (!menu) return;
    menu.innerHTML = Object.entries(RATIOS).map(([ratio, [w, h]]) => {
      const sw = w >= h ? 18 : Math.max(8, Math.round(18 * (w / h)));
      const sh = h > w ? 18 : Math.max(8, Math.round(18 * (h / w)));
      const active = state.project.ratio === ratio;
      return `<button class="cut-ratio-option${active ? " active" : ""}" type="button" role="menuitem" data-ratio="${ratio}"><span class="cut-ratio-shape-wrap"><span class="cut-ratio-shape" style="width:${sw}px;height:${sh}px"></span></span><span>${ratio}</span><span class="cut-ratio-option-size">${w}×${h}</span></button>`;
    }).join("");
  }

  function setRatio(ratio) {
    if (!RATIOS[ratio]) return;
    commit(() => {
      state.project.ratio = ratio;
      [state.project.width, state.project.height] = RATIOS[ratio];
    });
    $("cutRatioMenu")?.classList.add("hidden");
    $("cutRatioBtn")?.setAttribute("aria-expanded", "false");
  }

  async function importMedia() {
    if (!window.capriCut?.pickMedia) {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "video/*,image/*,audio/*";
      input.multiple = true;
      input.onchange = async () => {
        const files = Array.from(input.files || []);
        for (const file of files) {
          const url = URL.createObjectURL(file);
          const isAudio = file.type.startsWith("audio/");
          const isImage = file.type.startsWith("image/");
          const kind = isAudio ? "audio" : isImage ? "image" : "video";
          const asset = {
            id: uid("asset"), path: url, name: file.name.replace(/\.[^.]+$/, ""),
            kind, duration: isImage ? 5 : 10, width: 1280, height: 720, hasAudio: !isImage, thumbnail: isImage ? url : "",
          };
          commit(() => { state.assets.push(asset); state.project.clips.push(makeClip(asset)); });
        }
        const last = state.project.clips[state.project.clips.length - 1];
        if (last) select("clip", last.id);
      };
      input.click();
      return;
    }
    try {
      const files = await window.capriCut.pickMedia();
      if (!files.length) return;
      $("cutImport").disabled = true;
      $("cutImportAudio").disabled = true;
      for (const file of files) {
        const probe = await window.capriCut.probe(file);
        const ext = file.split(".").pop().toLowerCase();
        const kind = !probe.hasVideo && probe.hasAudio ? "audio" : ["png", "jpg", "jpeg", "webp"].includes(ext) ? "image" : "video";
        const thumb = kind === "audio" ? { dataUrl: "" } : await window.capriCut.thumbnail(file).catch(() => ({ dataUrl: "" }));
        const asset = {
          id: uid("asset"), path: probe.path, name: file.split(/[\\/]/).pop().replace(/\.[^.]+$/, ""),
          kind, duration: kind === "image" ? 5 : Math.max(0.2, num(probe.duration, 5)),
          width: num(probe.width), height: num(probe.height), hasAudio: Boolean(probe.hasAudio), thumbnail: thumb.dataUrl,
        };
        commit(() => {
          state.assets.push(asset);
          state.project.clips.push(makeClip(asset));
        });
      }
      const last = state.project.clips[state.project.clips.length - 1];
      if (last) select("clip", last.id);
    } catch (err) {
      $("cutAnalysisText").textContent = `I couldn't import that media: ${err?.message || err}`;
    } finally {
      $("cutImport").disabled = false;
      $("cutImportAudio").disabled = false;
    }
  }

  function makeClip(asset) {
    return {
      id: uid("clip"), assetId: asset.id, path: asset.path, name: asset.name, kind: asset.kind,
      sourceStart: 0, duration: asset.duration, speed: 1, volume: 1, fit: "contain", effect: "none", effectAmount: 1, effects: [], transitions: [],
      effectSettings: { ...EFFECT_SETTING_DEFAULTS, duration: Math.max(0.1, num(asset.duration, 5)) },
      brightness: 0, contrast: 1, saturation: 1, fadeIn: 0, fadeOut: 0, muted: false,
      reverse: false, audioEffect: "none", start: 0,
      transition: { style: "cut", duration: 0.45, start: -0.45 }, width: asset.width, height: asset.height, hasAudio: asset.hasAudio,
    };
  }

  function addAsset(id) {
    const asset = state.assets.find((a) => a.id === id);
    if (!asset) return;
    commit(() => state.project.clips.push(makeClip(asset)));
    select("clip", state.project.clips[state.project.clips.length - 1].id);
  }

  function addText(preset = "title") {
    const duration = Math.max(1, projectDuration() || 5);
    const presets = {
      title: { text: "YOUR TITLE", start: 0.35, duration: Math.min(3, duration), size: 58, position: "top", y: 0.18, animation: "rise" },
      caption: { text: "YOUR CAPTION", start: Math.min(0.6, duration / 3), duration: Math.min(4, duration), size: 38, position: "bottom", y: 0.82, animation: "fade" },
      lower: { text: "LOWER THIRD", start: Math.min(1, duration / 3), duration: Math.min(4, duration), size: 34, position: "bottom", y: 0.82, animation: "slide" },
      badge: { text: "NEW", start: Math.min(0.4, duration / 4), duration: Math.min(2, duration), size: 40, position: "top", y: 0.18, animation: "pop" },
      quote: { text: "“YOUR QUOTE”", start: 0.5, duration: Math.min(4, duration), size: 46, position: "middle", y: 0.5, animation: "fade", italic: true, backgroundAlpha: 0.35 },
      chapter: { text: "CHAPTER 01", start: 0.35, duration: Math.min(2.5, duration), size: 38, position: "top", y: 0.18, animation: "slide", font: "Bahnschrift", backgroundAlpha: 0.55 },
      neon: { text: "NEON", start: 0.35, duration: Math.min(3, duration), size: 64, position: "top", y: 0.2, animation: "pulse", font: "Arial Black", color: "#70f5c1", outlineColor: "#ff4d87", outline: 3, shadow: 6 },
      glitch: { text: "SIGNAL LOST", start: 0.4, duration: Math.min(2.5, duration), size: 54, position: "middle", y: 0.5, animation: "shake", font: "Cascadia Code", outline: 1, shadow: 4 },
      timestamp: { text: "00:00", start: 0.3, duration: Math.min(2, duration), size: 28, position: "bottom", y: 0.84, animation: "typewriter", font: "Consolas", bold: false, outline: 0, shadow: 0, backgroundAlpha: 0.5 },
      minimal: { text: "YOUR TEXT", start: 0.5, duration: Math.min(3, duration), size: 30, position: "bottom", y: 0.84, animation: "fade", font: "Segoe UI", bold: false, outline: 0, shadow: 0 },
    };
    const chosen = presets[preset] || presets.title;
    const text = {
      id: uid("text"), ...chosen, font: chosen.font || $("cutQuickFont").value || "Arial Black", color: chosen.color || "#ffffff",
      outlineColor: chosen.outlineColor || "#000000", outline: chosen.outline ?? 2, shadow: chosen.shadow ?? 1, opacity: 1, backgroundAlpha: chosen.backgroundAlpha ?? 0,
      bold: chosen.bold ?? preset !== "caption", italic: chosen.italic || false, x: 0.5,
    };
    commit(() => state.project.texts.push(text));
    select("text", text.id);
  }

  function splitSelected() {
    const item = selectedItem();
    if (!item || state.selected.kind === "look") return;
    if (state.selected.kind === "text") {
      const relative = state.playhead - num(item.start);
      if (relative <= 0.05 || relative >= clipDuration(item) - 0.05) return;
      commit(() => {
        const right = clone(item);
        right.id = uid("text");
        const originalDuration = num(item.duration);
        leftDuration(item, relative);
        right.start = num(item.start) + relative;
        right.duration = Math.max(0.1, originalDuration - relative * clamp(item.speed, 0.25, 4, 1));
        state.project.texts.splice(state.project.texts.indexOf(item) + 1, 0, right);
      });
      return;
    }
    const visuals = visualClips();
    const index = visuals.indexOf(item);
    if (item.kind === "audio") {
      const relative = state.playhead - num(item.start);
      if (relative <= 0.05 || relative >= clipDuration(item) - 0.05) return;
      commit(() => {
        const right = clone(item);
        right.id = uid("clip");
        const used = relative * clamp(item.speed, 0.25, 4, 1);
        const originalDuration = num(item.duration);
        item.duration = Math.max(0.1, used);
        right.sourceStart = item.reverse ? num(item.sourceStart) : num(item.sourceStart) + used;
        if (item.reverse) item.sourceStart = num(item.sourceStart) + originalDuration - used;
        right.duration = Math.max(0.1, originalDuration - used);
        right.start = num(item.start) + relative;
        item.fadeOut = 0;
        right.fadeIn = 0;
        state.project.clips.splice(state.project.clips.indexOf(item) + 1, 0, right);
      });
      return;
    }
    const isOverlaySplit = clipTrack(item) > 0;
    const relative = isOverlaySplit ? state.playhead - num(item.start) : state.playhead - visualStart(index);
    if (relative <= 0.05 || relative >= clipDuration(item) - 0.05) return;
    commit(() => {
      const right = clone(item);
      right.id = uid("clip");
      if (isOverlaySplit) right.start = Number((num(item.start) + relative).toFixed(2));
      const used = relative * clamp(item.speed, 0.25, 4, 1);
      const originalDuration = num(item.duration);
      const totalTimeline = clipDuration(item);
      // Split every effect instance by overlap: each side keeps only the
      // instances (trimmed to the cut) that actually cover it. The right
      // half gets fresh uids so no instance uid is ever shared.
      const leftInstances = [];
      const rightInstances = [];
      for (const inst of normalizeEffectStack(item)) {
        const instEnd = inst.start + inst.duration;
        if (inst.start < relative) {
          leftInstances.push({ ...inst, parameters: { ...inst.parameters }, duration: Math.max(0.1, Math.min(instEnd, relative) - inst.start) });
        }
        if (instEnd > relative) {
          const rStart = Math.max(0, inst.start - relative);
          rightInstances.push({
            ...inst, uid: uid("fx"), parameters: { ...inst.parameters },
            start: Number(rStart.toFixed(3)),
            duration: Math.max(0.1, Math.min(instEnd, totalTimeline) - relative - rStart),
          });
        }
      }
      item.duration = Math.max(0.1, used);
      // The original outgoing join now belongs after the right half.
      item.transitions = [];
      item.transition = { style: "cut", styles: [], duration: 0.45, start: -0.45 };
      right.sourceStart = item.reverse ? num(item.sourceStart) : num(item.sourceStart) + used;
      if (item.reverse) item.sourceStart = num(item.sourceStart) + originalDuration - used;
      right.duration = Math.max(0.1, originalDuration - used);
      item.fadeOut = 0;
      right.fadeIn = 0;
      item.effects = leftInstances;
      right.effects = rightInstances;
      item.effectSettings = normalizeEffectSettings(item);
      right.effectSettings = normalizeEffectSettings(right);
      clampEffectInstances(item);
      clampEffectInstances(right);
      normalizeTransitionInstances(right).forEach((t) => { t.uid = uid("tr"); });
      syncTransitionMirror(right);
      state.project.clips.splice(state.project.clips.indexOf(item) + 1, 0, right);
    });
  }

  function leftDuration(item, timelineDuration) {
    item.duration = Math.max(0.1, timelineDuration * clamp(item.speed, 0.25, 4, 1));
  }

  function duplicateSelected() {
    const item = selectedItem();
    if (!item) return;
    commit(() => {
      const copy = clone(item);
      copy.id = uid(state.selected.kind === "text" ? "text" : "clip");
      reuidClipInstances(copy);
      if (state.selected.kind === "text") {
        copy.start = num(item.start) + clipDuration(item);
        state.project.texts.splice(state.project.texts.indexOf(item) + 1, 0, copy);
      } else if (state.selected.kind === "look") {
        copy.id = uid("look");
        copy.start = num(item.start) + num(item.duration, 5);
        state.project.detachedLooks.splice(state.project.detachedLooks.indexOf(item) + 1, 0, copy);
      } else if (item.kind === "audio") {
        copy.start = num(item.start) + clipDuration(item);
        state.project.clips.splice(state.project.clips.indexOf(item) + 1, 0, copy);
      } else {
        if (clipTrack(copy) > 0) copy.start = Number((num(item.start) + clipDuration(item) + 0.05).toFixed(2));
        state.project.clips.splice(state.project.clips.indexOf(item) + 1, 0, copy);
        if (clipTrack(copy) > 0) resolveTrackOverlaps(clipTrack(copy));
      }
      state.selected = { kind: state.selected.kind, id: copy.id };
    });
  }

  // ---- Marquee multi-selection (CapCut-style box select) ----
  // Dragging on empty lane background draws a box; every clip, effect
  // segment, transition, text or audio clip intersecting the box becomes
  // selected together (state.multi), with state.selected as the primary
  // item for the inspector. Ctrl+C/V/Delete then act on the whole box.
  let marqueeDrag = null;
  const getMulti = () => (state.multi = state.multi || []);
  const selEntryKey = (m) => `${m.kind}:${m.id}:${m.effectUid || m.transitionUid || ""}`;

  function paintMultiSelection(override = null) {
    const keys = new Set((override || getMulti()).map(selEntryKey));
    document.querySelectorAll(".multi-selected").forEach((el) => el.classList.remove("multi-selected"));
    if (!keys.size) return;
    const mark = (el, key) => { if (keys.has(key)) el.classList.add("multi-selected"); };
    document.querySelectorAll(".cut-clip[data-clip-id]").forEach((el) => mark(el, `clip:${el.dataset.clipId}:`));
    document.querySelectorAll(".cut-clip[data-audio-id]").forEach((el) => mark(el, `clip:${el.dataset.audioId}:`));
    document.querySelectorAll(".cut-clip[data-text-id]").forEach((el) => mark(el, `text:${el.dataset.textId}:`));
    document.querySelectorAll(".cut-look-segment[data-effect-uid]").forEach((el) => mark(el, `look-seg:${el.dataset.clipId}:${el.dataset.effectUid}`));
    document.querySelectorAll(".cut-look-segment[data-look-id]").forEach((el) => mark(el, `look:${el.dataset.lookId}:`));
    document.querySelectorAll(".cut-transition-marker").forEach((el) => {
      const cid = el.dataset.transitionClipId || el.dataset.clipId || "";
      if (!cid) return;
      for (const k of keys) {
        if (k.startsWith(`transition:${cid}:`)) { el.classList.add("multi-selected"); break; }
      }
    });
  }

  function clearMultiSelection() {
    if (!getMulti().length) return;
    state.multi = [];
    paintMultiSelection();
  }

  function toggleMultiEntry(entry) {
    const list = getMulti();
    const key = selEntryKey(entry);
    const at = list.findIndex((m) => selEntryKey(m) === key);
    if (at >= 0) list.splice(at, 1);
    else list.push(entry);
    paintMultiSelection();
  }

  function marqueeHits(x0, y0, x1, y1) {
    const tA = trackTimeAt($("cutVideoTrack"), Math.min(x0, x1));
    const tB = trackTimeAt($("cutVideoTrack"), Math.max(x0, x1));
    const yA = Math.min(y0, y1);
    const yB = Math.max(y0, y1);
    const laneOn = (id) => {
      const el = $(id);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.bottom >= yA && r.top <= yB;
    };
    const lookOn = laneOn("cutLookTrack");
    const videoOn = laneOn("cutVideoTrack");
    const overlayLaneOn = (n) => { const el = document.getElementById("cutTrack" + n); if (!el) return false; const r = el.getBoundingClientRect(); return r.bottom >= yA && r.top <= yB; };
    const textOn = laneOn("cutTextTrack");
    const audioOn = laneOn("cutAudioTrack");
    const overlaps = (a, b) => a < tB && b > tA;
    const hits = [];
    const visuals = visualClips();
    if (videoOn) {
      visuals.forEach((clip, i) => {
        if (overlaps(visualStart(i), visualStart(i) + clipDuration(clip))) hits.push({ kind: "clip", id: clip.id });
      });
    }
    for (let n = 1; n < videoTrackCount(); n += 1) {
      if (!overlayLaneOn(n)) continue;
      overlayClips(n).forEach((clip) => {
        if (overlaps(num(clip.start), num(clip.start) + clipDuration(clip))) hits.push({ kind: "clip", id: clip.id });
      });
    }
    if (videoOn || lookOn) {
      visuals.forEach((clip, i) => {
        const joinEnd = visualStart(i) + clipDuration(clip);
        if (i < visuals.length - 1 && joinEnd >= tA && joinEnd <= tB) {
          const list = normalizeTransitionInstances(clip);
          const first = list.find((t) => t.enabled !== false) || list[0];
          if (first) hits.push({ kind: "transition", id: clip.id, transitionUid: first.uid });
        }
      });
    }
    if (lookOn) {
      allVisuals().forEach((clip) => {
        const base = clipBaseStart(clip);
        normalizeEffectStack(clip).forEach((inst) => {
          if (overlaps(base + inst.start, base + inst.start + inst.duration)) hits.push({ kind: "look-seg", id: clip.id, effectUid: inst.uid });
        });
      });
      (state.project.detachedLooks || []).forEach((look) => {
        if (overlaps(num(look.start), num(look.start) + clipDuration(look))) hits.push({ kind: "look", id: look.id });
      });
    }
    if (textOn) {
      (state.project.texts || []).forEach((text) => {
        if (overlaps(num(text.start), num(text.start) + clipDuration(text))) hits.push({ kind: "text", id: text.id });
      });
    }
    if (audioOn) {
      audioClips().forEach((clip) => {
        if (overlaps(num(clip.start), num(clip.start) + clipDuration(clip))) hits.push({ kind: "clip", id: clip.id });
      });
    }
    return hits;
  }

  function finishMarquee(event, cancelled = false) {
    const drag = marqueeDrag;
    marqueeDrag = null;
    $("cutMarqueeBand")?.classList.add("hidden");
    if (!drag) return;
    if (drag.active) {
      const hits = marqueeHits(drag.startX, drag.startY, event.clientX, event.clientY);
      state.multi = hits;
      if (hits.length) {
        const first = hits[0];
        state.selected = { kind: first.kind, id: first.id };
        if (first.effectUid) state.selected.effectUid = first.effectUid;
        if (first.transitionUid) state.selected.transitionUid = first.transitionUid;
      } else {
        state.selected = null;
      }
      paintMultiSelection();
      renderInspector();
      $("cutTimelineStatus").textContent = hits.length
        ? `${hits.length} ITEMS SELECTED`
        : `${state.project.clips.length} MEDIA · ${state.project.texts.length} TEXT`;
    } else if (!cancelled) {
      // Plain click on empty lane background: seek there (the previous
      // behavior) and drop any marquee selection.
      clearMultiSelection();
      seekFromTimeline(event);
    }
  }
  function deleteSelected() {
    if (getMulti().length) {
      const items = [...getMulti()];
      commit(() => {
        state.multi = [];
        for (const m of items) {
          if (m.kind === "look-seg") {
            const clip = findItem(m.id, "clip");
            if (clip && clip.kind !== "audio") {
              clip.effects = normalizeEffectStack(clip).filter((e) => e.uid !== m.effectUid);
              syncEffectMirror(clip);
            }
          } else if (m.kind === "transition") {
            const clip = findItem(m.id, "clip");
            if (clip && clip.kind !== "audio") {
              const list = normalizeTransitionInstances(clip);
              let at = m.transitionUid ? list.findIndex((t) => t.uid === m.transitionUid) : -1;
              if (at < 0) at = list.findIndex((t) => t.enabled !== false);
              if (at >= 0) list.splice(at, 1);
              list.forEach((t, i) => { t.order = i; });
              clip.transitions = list;
              syncTransitionMirror(clip);
            }
          }
        }
        for (const m of items) {
          if (m.kind === "clip") state.project.clips = state.project.clips.filter((c) => c.id !== m.id);
          else if (m.kind === "text") state.project.texts = state.project.texts.filter((t) => t.id !== m.id);
          else if (m.kind === "look") state.project.detachedLooks = state.project.detachedLooks.filter((l) => l.id !== m.id);
        }
        state.selected = null;
      });
      return;
    }
    const item = selectedItem();
    if (!item) return;
    commit(() => {
      if (state.selected.kind === "text") state.project.texts = state.project.texts.filter((t) => t.id !== item.id);
      else if (state.selected.kind === "look") state.project.detachedLooks = state.project.detachedLooks.filter((look) => look.id !== item.id);
      else if (state.selected.kind === "look-seg") {
        const inst = selectedEffectInstance(item);
        if (inst) item.effects = normalizeEffectStack(item).filter((e) => e.uid !== inst.uid);
        syncEffectMirror(item);
      } else if (state.selected.kind === "transition") {
        // Remove the selected instance at this join; fall back to the
        // first enabled when no specific instance is selected.
        const list = normalizeTransitionInstances(item);
        let at = state.selected.transitionUid ? list.findIndex((t) => t.uid === state.selected.transitionUid) : -1;
        if (at < 0) at = list.findIndex((t) => t.enabled !== false);
        if (at >= 0) list.splice(at, 1);
        else list.shift();
        list.forEach((t, i) => { t.order = i; });
        item.transitions = list;
        syncTransitionMirror(item);
      } else {
        state.project.clips = state.project.clips.filter((c) => c.id !== item.id);
      }
      state.selected = null;
    });
  }

  // CapCut Desktop (verified): Alt+Left/Right nudges the selected object
  // one frame; Q/W ripple-trim everything left/right of the playhead.
  function nudgeSelected(dir) {
    const item = selectedItem();
    if (!item) return;
    const frame = 1 / 30;
    let feasible = true;
    if (state.selected.kind === "look-seg") feasible = Boolean(selectedEffectInstance(item));
    else if (state.selected.kind === "transition") feasible = normalizeTransitionInstances(item).length > 0;
    else if (item.kind !== "audio" && state.selected.kind === "clip") {
      const visuals = visualClips();
      const idx = visuals.indexOf(item);
      feasible = idx >= 0 && Boolean(visuals[idx + dir]);
    }
    if (!feasible) return;
    commit(() => {
      if (state.selected.kind === "text" || state.selected.kind === "look") {
        item.start = Number(Math.max(0, num(item.start) + dir * frame).toFixed(3));
      } else if (state.selected.kind === "look-seg") {
        const inst = selectedEffectInstance(item);
        if (inst) {
          inst.start = Number(clamp(inst.start + dir * frame, 0, Math.max(0, clipDuration(item) - inst.duration), 0).toFixed(3));
          syncEffectMirror(item);
        }
      } else if (state.selected.kind === "transition") {
        const list = normalizeTransitionInstances(item);
        const inst = (state.selected?.transitionUid && list.find((t) => t.uid === state.selected.transitionUid)) || list.find((t) => t.enabled !== false) || list[0];
        if (inst) {
          inst.start = Number(clamp(inst.start + dir * frame, -inst.duration, -0.05, -inst.duration).toFixed(3));
          item.transitions = list;
          syncTransitionMirror(item);
        }
      } else if (item.kind === "audio") {
        item.start = Number(Math.max(0, num(item.start) + dir * frame).toFixed(3));
      } else {
        // Main-track visuals derive start from order (always-magnetic
        // track), so nudging a visual clip swaps it with its neighbour.
        const visuals = visualClips();
        const idx = visuals.indexOf(item);
        const other = visuals[idx + dir];
        if (idx < 0 || !other) return;
        const a = state.project.clips.indexOf(item);
        const b = state.project.clips.indexOf(other);
        if (a < 0 || b < 0) return;
        [state.project.clips[a], state.project.clips[b]] = [state.project.clips[b], state.project.clips[a]];
      }
    });
  }

  function rippleTrimSelected(side) {
    const item = selectedItem();
    if (!item) return;
    if (state.selected.kind === "look-seg") {
      const inst = selectedEffectInstance(item);
      const visuals = visualClips();
      const index = visuals.indexOf(item);
      if (!inst || index < 0) return;
      const local = state.playhead - visualStart(index);
      if (local <= inst.start + 0.05 || local >= inst.start + inst.duration - 0.05) return;
      commit(() => {
        if (side === "right") {
          inst.duration = Number(Math.max(0.1, local - inst.start).toFixed(2));
        } else {
          const delta = local - inst.start;
          inst.sourceIn = num(inst.sourceIn) + delta;
          inst.start = Number(local.toFixed(2));
          inst.duration = Number(Math.max(0.1, inst.duration - delta).toFixed(2));
        }
        syncEffectMirror(item);
      });
      return;
    }
    if (state.selected.kind === "look") {
      const start = num(item.start);
      const end = start + num(item.duration, 5);
      if (state.playhead <= start + 0.05 || state.playhead >= end - 0.05) return;
      commit(() => {
        if (side === "right") item.duration = Number(Math.max(0.1, state.playhead - start).toFixed(2));
        else {
          item.start = Number(state.playhead.toFixed(2));
          item.duration = Number(Math.max(0.1, end - state.playhead).toFixed(2));
        }
        item.effectSettings = { ...normalizeEffectSettings(item), duration: item.duration };
      });
      return;
    }
    if (state.selected.kind === "transition") return;
    const beforeIds = new Set([...state.project.clips, ...state.project.texts].map((x) => x.id));
    splitSelected();
    const pool = state.selected.kind === "text" ? state.project.texts : state.project.clips;
    const right = pool.find((x) => !beforeIds.has(x.id));
    if (!right) return;
    const drop = side === "right" ? right : item;
    const keep = side === "right" ? item : right;
    const kind = state.selected.kind;
    commit(() => {
      if (kind === "text") state.project.texts = state.project.texts.filter((t) => t.id !== drop.id);
      else state.project.clips = state.project.clips.filter((c) => c.id !== drop.id);
      state.selected = { kind, id: keep.id };
    });
  }

  function applyEffect(effect, clipId = null, kind = "effect", atTime = null) {
    if (!EFFECT_IDS.has(effect)) return false;
    let item = clipId ? findItem(clipId, "clip") : selectedItem();
    if (!clipId && state.selected?.kind === "look") {
      commit(() => {
        if (effect === "none") {
          state.project.detachedLooks = state.project.detachedLooks.filter((look) => look.id !== item.id);
          state.selected = null;
        } else {
          item.effect = effect;
          item.duration = clipDuration(item);
          item.effectSettings = { ...EFFECT_SETTING_DEFAULTS, duration: item.duration };
        }
      });
      return true;
    }
    if (!clipId && !(item && item.kind !== "audio" && ["clip", "look-seg", "transition"].includes(state.selected?.kind))) {
      // No usable clip selection (text/look/transition/none/stale): fall
      // back to the clip under the playhead instead of silently doing
      // nothing — the preset click must never feel dead.
      const atPlayhead = visualAt(state.playhead);
      if (atPlayhead && atPlayhead.kind !== "audio") { item = atPlayhead; clipId = atPlayhead.id; }
    }
    if (!item || item.kind === "audio") {
      $("cutAnalysisText").textContent = "Select a video or image clip on the timeline first.";
      return false;
    }
    if (clipId) select("clip", clipId);
    previewTestEffect = "";
    const hadPreview = Boolean($("cutPreview")?.src);
    const before = snapshot();
    if (effect === "none") {
      // Explicit "None" preset: deliberate clear-all for this clip only.
      item.effects = [];
      syncEffectMirror(item);
    } else {
      // Append a new independent instance. Existing instances (including
      // duplicates of this same preset) are never replaced or modified.
      // When dropped at a timeline/preview position (atTime), the instance
      // is a fixed-size rectangle segment starting exactly there
      // (DROP_FX_SECONDS long, clamped to the clip end) — edge-resizable,
      // never stretched to the clip end.
      const timing = typeof atTime === "number" && Number.isFinite(atTime) ? { start: atTime, duration: DROP_FX_SECONDS } : null;
      addEffectInstance(item, effect, kind, timing);
    }
    pushHistory(before);
    persist();
    renderAll();
    applyLivePreviewStyle();
    if (!hadPreview) schedulePreview();
    return true;
  }

  function attachLook(lookId, clipId) {
    const look = findItem(lookId, "look");
    const clip = findItem(clipId, "clip");
    if (!look || !clip || clip.kind === "audio") return false;
    commit(() => {
      const index = visualClips().indexOf(clip);
      const total = clipDuration(clip);
      const start = clamp(num(look.start) - visualStart(index), 0, Math.max(0, total - 0.1), 0);
      const duration = clamp(num(look.duration, 5), 0.1, total - start, total - start);
      // Append the detached look as a new instance instead of replacing
      // whatever is already stacked on this clip. Its grade only takes
      // over when the clip is currently neutral, never stomping a grade
      // the user already set.
      if (EFFECT_IDS.has(look.effect) && look.effect !== "none") {
        const stack = normalizeEffectStack(clip);
        stack.push({ uid: uid("fx"), id: look.effect, kind: "effect", amount: clamp(look.effectAmount, 0, 1, 1), enabled: true, start, duration, order: stack.length, parameters: {} });
        clip.effects = stack;
        syncEffectMirror(clip);
      }
      if (!num(clip.brightness) && clamp(clip.contrast, 0.5, 2, 1) === 1 && clamp(clip.saturation, 0, 3, 1) === 1) {
        clip.brightness = look.brightness;
        clip.contrast = look.contrast;
        clip.saturation = look.saturation;
      }
      state.project.detachedLooks = state.project.detachedLooks.filter((item) => item.id !== look.id);
      state.selected = { kind: "clip", id: clip.id };
    });
    return true;
  }

  function applyTransition(style, clipId = null) {
    if (!TRANSITION_IDS.has(style)) return false;
    const visuals = visualClips();
    const item = clipId ? findItem(clipId, "clip") : selectedItem();
    let clip = null;
    if (item && item.kind !== "audio" && visuals.includes(item)) clip = item;
    if (!clip && !clipId) {
      const atPlayhead = visualAt(state.playhead);
      if (atPlayhead && atPlayhead.kind !== "audio") clip = atPlayhead;
    }
    if (!clip) clip = visuals[Math.max(0, visuals.length - 2)] || null;
    if (clip && visuals.indexOf(clip) === visuals.length - 1) clip = visuals[visuals.length - 2] || null;
    if (!clip || visuals.indexOf(clip) === visuals.length - 1) {
      $("cutAnalysisText").textContent = "A transition belongs after a clip. Add at least two clips, then drop it on the first clip or a timeline join.";
      return false;
    }
    commit(() => {
      const duration = clamp(clip.transition?.duration, 0.05, 1.5, 0.45);
      if (style === "cut") {
        // Explicit Hard Cut at this join only; other joins are untouched.
        clip.transitions = [];
        clip.transition = { style: "cut", styles: [], duration, start: -duration };
      } else {
        // Append to this join's instance list; other joins keep theirs.
        addTransitionInstance(clip, style);
      }
    });
    select("clip", clip.id);
    return true;
  }

  function applyAudioTool(tool) {
    const item = selectedItem();
    if (!item || state.selected.kind !== "clip") {
      $("cutAnalysisText").textContent = "Select a media clip with sound first.";
      return;
    }
    commit(() => {
      if (tool === "fade") { item.fadeIn = 0.3; item.fadeOut = 0.5; }
      if (["voice", "bass", "treble", "warm", "bright", "radio", "echo", "reverb", "compress", "normalize"].includes(tool)) item.audioEffect = tool;
      if (tool === "mute") item.muted = !item.muted;
      if (tool === "restore") { item.muted = false; item.volume = 1; item.fadeIn = 0; item.fadeOut = 0; item.audioEffect = "none"; }
    });
  }

  function reverseSelected() {
    const item = selectedItem();
    if (!item || state.selected.kind !== "clip" || !["audio", "video"].includes(item.kind)) {
      $("cutAnalysisText").textContent = "Select a video or audio clip to reverse it.";
      return;
    }
    commit(() => { item.reverse = !item.reverse; });
  }

  function quickTextStyle(style) {
    const item = selectedItem();
    if (!item || state.selected.kind !== "text") {
      $("cutAnalysisText").textContent = "Add or select text first.";
      return;
    }
    commit(() => {
      if (style === "bold") item.bold = !item.bold;
      if (style === "italic") item.italic = !item.italic;
      if (style === "shadow") { item.shadow = item.shadow ? 0 : 4; item.outline = Math.max(1, item.outline); }
      if (style === "outline") item.outline = num(item.outline) >= 4 ? 2 : 5;
      if (style === "neon") {
        const active = num(item.shadow) >= 6;
        item.color = active ? "#ffffff" : "#70f5c1";
        item.outlineColor = active ? "#000000" : "#ff4d87";
        item.shadow = active ? 1 : 7;
        item.outline = active ? 2 : 3;
        item.animation = active ? "none" : "pulse";
      }
      if (style === "glitch") { item.font = "Cascadia Code"; item.animation = "shake"; item.shadow = 4; item.outline = 1; }
      if (style === "nobg") item.backgroundAlpha = num(item.backgroundAlpha) === 0 ? 0.5 : 0;
    });
  }

  async function chooseOutput() {
    if (!window.capriCut?.pickOutputRoot) return;
    try {
      const result = await window.capriCut.pickOutputRoot();
      if (result?.ok) { state.outputDir = result.dir; renderInspector(); }
    } catch (err) { $("cutAnalysisText").textContent = err?.message || String(err); }
  }

  async function loadOutput() {
    if (!window.capriCut?.outputRoot) return;
    try {
      const result = await window.capriCut.outputRoot();
      if (result?.dir) state.outputDir = result.dir;
    } catch { /* default folder is enough */ }
  }

  function togglePlay() {
    if (liveState.playing) stopLivePlayback();
    else startLivePlayback();
  }

  function openExport() {
    state.exportResult = null;
    $("cutExportResult").classList.add("hidden");
    $("cutExportProgress").classList.add("hidden");
    $("cutExportRun").disabled = false;
    $("cutExportRatio").value = state.project.ratio in RATIOS ? state.project.ratio : "CUSTOM";
    $("cutExportSheet").classList.remove("hidden");
  }

  function closeExport() { $("cutExportSheet").classList.add("hidden"); }

  async function runExport() {
    const format = state.exportFormat;
    const ratio = $("cutExportRatio").value;
    const project = clone(state.project);
    if (RATIOS[ratio]) {
      project.ratio = ratio;
      [project.width, project.height] = RATIOS[ratio];
    }
    $("cutExportRun").disabled = true;
    $("cutExportOpenFile").disabled = false;
    $("cutExportRevealFile").disabled = false;
    $("cutExportProgress").classList.remove("hidden");
    $("cutExportResult").classList.add("hidden");
    try {
      const result = await window.capriCut.export(project, format);
      state.exportResult = result;
      $("cutExportResultText").textContent = `${result.format.toUpperCase()} saved: ${result.path}`;
      $("cutExportResult").classList.remove("hidden");
    } catch (err) {
      $("cutExportResultText").textContent = `Export failed: ${err?.message || err}`;
      $("cutExportResult").classList.remove("hidden");
      $("cutExportOpenFile").disabled = true;
      $("cutExportRevealFile").disabled = true;
    } finally {
      $("cutExportProgress").classList.add("hidden");
      $("cutExportRun").disabled = false;
    }
  }

  async function analyseVideo() {
    const first = visualClips()[0];
    if (!first) {
      $("cutAnalysisText").textContent = "Import a video first, then I can analyze it.";
      return;
    }
    if (state.analysing) return;
    state.analysing = true;
    $("cutAnalyse").disabled = true;
    $("cutAnalyse").textContent = "ANALYZING";
    $("cutAnalysisText").textContent = "Sampling the picture, scene changes and sound…";
    $("cutSuggestions").innerHTML = "";
    try {
      const duration = Math.max(0.5, projectDuration());
      const videoSources = visualClips().filter((c) => c.kind === "video").slice(0, 4);
      const frameSources = videoSources.length ? videoSources : visualClips().slice(0, 4);
      const perClip = frameSources.length === 1 ? 4 : frameSources.length === 2 ? 2 : 1;
      const frameJobs = frameSources.map((clip) => {
        const timelineDuration = clipDuration(clip);
        const sourceStart = num(clip.sourceStart);
        const sourceEnd = Math.max(sourceStart, sourceStart + num(clip.duration) - 0.05);
        const times = Array.from({ length: perClip }, (_, index) => {
          const offset = timelineDuration * (index + 0.5) / perClip * clamp(clip.speed, 0.25, 4, 1);
          return clamp(clip.reverse ? sourceStart + num(clip.duration) - offset : sourceStart + offset, sourceStart, sourceEnd, sourceStart);
        });
        return window.capriDev?.frames?.({ video: clip.path, times, width: 720, quality: 5 });
      });
      const sceneJobs = videoSources.map((clip) => window.capriDev?.scenes?.({
        video: clip.path, threshold: 0.28, start: num(clip.sourceStart), duration: num(clip.duration),
      }));
      const audioSource = visualClips().find((c) => c.hasAudio) || audioClips()[0] || first;
      const [frameResults, sceneResults, audioResult] = await Promise.allSettled([
        Promise.allSettled(frameJobs), Promise.allSettled(sceneJobs),
        window.capriDev?.audioAnalyse?.({ video: audioSource.path, maxSeconds: Math.min(180, Math.max(10, num(audioSource.duration))) }),
      ]);
      const frames = frameResults.status === "fulfilled"
        ? frameResults.value.flatMap((result) => result.status === "fulfilled" ? result.value?.frames || [] : []).slice(0, 4)
        : [];
      const sceneCount = sceneResults.status === "fulfilled"
        ? sceneResults.value.reduce((sum, result) => sum + (result.status === "fulfilled" ? result.value?.times?.length || result.value?.scenes?.length || result.value?.count || 0 : 0), 0)
        : 0;
      const audioEvents = audioResult.status === "fulfilled" ? audioResult.value?.events || [] : [];
      const bridge = window.capriDevBridge;
      if (!bridge?.api) throw new Error("The local AI bridge is unavailable.");
      const controller = new AbortController();
      const analysisTimer = setTimeout(() => controller.abort(), 45_000);
      let response;
      try {
        const http = await bridge.api("/api/dev/cut/suggest", {
          method: "POST",
          signal: controller.signal,
          body: JSON.stringify({
            frames: frames.map((f) => f.dataUrl).filter(Boolean),
            duration, width: state.project.width, height: state.project.height, ratio: state.project.ratio,
            sceneCount, audioEvents,
            clips: state.project.clips.map((c) => ({ id: c.id, name: c.name, kind: c.kind, duration: clipDuration(c), width: c.width, height: c.height, hasAudio: c.hasAudio })),
          }),
        });
        const payload = await http.json();
        if (!http.ok) throw new Error(payload?.error || `Analysis request failed (${http.status}).`);
        response = payload;
      } finally {
        clearTimeout(analysisTimer);
      }
      state.suggestions = response.suggestions || [];
      $("cutAnalysisText").textContent = response.summary || "I analyzed the sampled frames and timeline.";
      renderSuggestions();
    } catch (err) {
      $("cutAnalysisText").textContent = `I couldn't finish the analysis: ${err?.message || err}`;
    } finally {
      state.analysing = false;
      $("cutAnalyse").disabled = false;
      $("cutAnalyse").textContent = "ANALYZE VIDEO";
    }
  }

  function renderSuggestions() {
    $("cutSuggestions").innerHTML = state.suggestions.map((s) => `
      <div class="cut-suggestion" data-suggestion-id="${esc(s.id)}">
        <div><div class="cut-suggestion-title">${esc(s.title)}</div><div class="cut-suggestion-reason">${esc(s.reason)}</div><div class="cut-suggestion-reason">Do you want me to add this suggestion?</div></div>
        <div class="cut-suggestion-actions"><button class="cut-mini cut-yes" type="button" data-suggest="yes">YES</button><button class="cut-mini cut-no" type="button" data-suggest="no">NO</button></div>
      </div>`).join("");
  }

  function applySuggestion(id, answer) {
    const card = [...document.querySelectorAll(".cut-suggestion")].find((el) => el.dataset.suggestionId === id);
    if (!card) return;
    if (answer === "no") {
      card.querySelector(".cut-suggestion-actions").innerHTML = '<span class="cut-media-meta">SKIPPED</span>';
      return;
    }
    const suggestion = state.suggestions.find((s) => s.id === id);
    if (!suggestion) return;
    commit(() => {
      if (suggestion.type === "effect") {
        const clip = state.project.clips.find((c) => c.id === suggestion.clipId) || visualClips()[0];
        if (clip) addEffectInstance(clip, suggestion.value, "effect");
      } else if (suggestion.type === "transition") {
        const clip = state.project.clips.find((c) => c.id === suggestion.clipId) || visualClips()[0];
        if (clip) addTransitionInstance(clip, suggestion.value);
      } else if (suggestion.type === "text") {
        state.project.texts.push({
          id: uid("text"), text: suggestion.value.text, start: suggestion.value.start, duration: suggestion.value.duration,
          animation: suggestion.value.animation, position: suggestion.value.position, font: suggestion.value.font,
          size: suggestion.value.size, color: "#ffffff", outlineColor: "#000000", outline: 2, shadow: 1,
          opacity: 1, backgroundAlpha: 0, bold: true, italic: false, x: 0.5, y: suggestion.value.position === "top" ? 0.18 : suggestion.value.position === "middle" ? 0.5 : 0.82,
        });
      } else if (suggestion.type === "font") {
        let text = selectedItem();
        if (!text || state.selected.kind !== "text") {
          text = { id: uid("text"), text: "YOUR TITLE", start: 0.4, duration: 3, position: "top", animation: "rise", size: 52, color: "#ffffff", outlineColor: "#000000", outline: 2, shadow: 1, opacity: 1, backgroundAlpha: 0, bold: true, italic: false, x: 0.5, y: 0.18 };
          state.project.texts.push(text);
        }
        text.font = suggestion.value;
        state.selected = { kind: "text", id: text.id };
      } else if (suggestion.type === "audio") {
        const clip = state.project.clips.find((c) => c.id === suggestion.clipId) || state.project.clips[0];
        if (clip) Object.assign(clip, suggestion.value);
      } else if (suggestion.type === "ratio") {
        state.project.ratio = suggestion.value;
        [state.project.width, state.project.height] = RATIOS[suggestion.value];
      }
    });
    card.querySelector(".cut-suggestion-actions").innerHTML = '<span class="cut-media-meta">ADDED · UNDO ANYTIME</span>';
  }

  function toggleInspector(force) {
    const open = typeof force === "boolean" ? force : !screen.classList.contains("inspector-open");
    screen.classList.toggle("inspector-open", open);
    $("cutInspectorToggle").setAttribute("aria-expanded", String(open));
  }

  const defaultPanelWidths = () => window.innerWidth <= 680 ? { library: 128, inspector: 262 } : window.innerWidth <= 900 ? { library: 150, inspector: 262 } : window.innerWidth <= 1120 ? { library: 190, inspector: 230 } : { library: 218, inspector: 262 };
  let panelLayout = defaultPanelWidths();

  function normalizePanelLayout() {
    const compact = window.innerWidth <= 900;
    const otherMinimum = compact ? 0 : 220;
    const centerMinimum = 240;
    const maxLibrary = Math.max(112, window.innerWidth - otherMinimum - (compact ? 7 : 14) - centerMinimum);
    panelLayout.library = clamp(panelLayout.library, 112, Math.min(480, maxLibrary));
    if (compact) {
      // Compact inspector is an overlay tab; still clamp its drag width so
      // the preview center always keeps a usable minimum beside it.
      panelLayout.inspector = clamp(panelLayout.inspector, 200, Math.max(200, window.innerWidth - 170));
    } else {
      const maxInspector = Math.max(220, window.innerWidth - panelLayout.library - 14 - centerMinimum);
      panelLayout.inspector = clamp(panelLayout.inspector, 220, Math.min(480, maxInspector));
    }
  }

  function applyPanelLayout() {
    normalizePanelLayout();
    const workspace = document.querySelector(".cut-workspace");
    workspace.style.setProperty("--cut-library-width", `${panelLayout.library}px`);
    workspace.style.setProperty("--cut-inspector-width", `${panelLayout.inspector}px`);
    document.querySelectorAll("[data-resize]").forEach((resizer) => {
      resizer.setAttribute("aria-valuenow", String(Math.round(panelLayout[resizer.dataset.resize])));
    });
  }

  function savePanelLayout() {
    try { localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(panelLayout)); } catch { /* private mode or quota */ }
  }

  function setupPanelLayout() {
    try {
      const saved = JSON.parse(localStorage.getItem(LAYOUT_STORAGE_KEY) || "null");
      if (Number.isFinite(saved?.library) && Number.isFinite(saved?.inspector)) panelLayout = saved;
    } catch { /* defaults are enough */ }
    applyPanelLayout();
    let resizing = null;
    document.querySelectorAll("[data-resize]").forEach((resizer) => {
      resizer.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || getComputedStyle(resizer).display === "none") return;
        event.preventDefault();
        const kind = resizer.dataset.resize;
        resizing = { kind, x: event.clientX, width: panelLayout[kind] };
        resizer.classList.add("dragging");
        // Track on document (not only the handle) so the drag follows the
        // pointer even if the handle moves under it mid-drag — the panel
        // must never feel like the divider "goes into" the panel.
        const move = (moveEvent) => {
          if (!resizing || moveEvent.pointerId !== event.pointerId) return;
          const delta = kind === "library" ? moveEvent.clientX - resizing.x : resizing.x - moveEvent.clientX;
          panelLayout[kind] = resizing.width + delta;
          applyPanelLayout();
        };
        const finish = () => {
          document.removeEventListener("pointermove", move);
          document.removeEventListener("pointerup", finish);
          document.removeEventListener("pointercancel", finish);
          resizing = null;
          resizer.classList.remove("dragging");
          savePanelLayout();
        };
        document.addEventListener("pointermove", move);
        document.addEventListener("pointerup", finish);
        document.addEventListener("pointercancel", finish);
      });
      resizer.addEventListener("dblclick", () => {
        panelLayout[resizer.dataset.resize] = defaultPanelWidths()[resizer.dataset.resize];
        applyPanelLayout();
        savePanelLayout();
      });
      resizer.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) return;
        event.preventDefault();
        if (event.key === "Home") panelLayout = defaultPanelWidths();
        else panelLayout[resizer.dataset.resize] += (event.key === "ArrowRight" ? 1 : -1) * (event.shiftKey ? 48 : 16);
        applyPanelLayout();
        savePanelLayout();
      });
    });
    window.addEventListener("resize", applyPanelLayout);
  }

  function renderProjectMenu() {
    const index = projectIndex();
    const projects = [...index.projects].sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    $("cutProjectCount").textContent = `${projects.length} SAVED`;
    $("cutProjectList").innerHTML = projects.length ? projects.map((project, order) => {
      const current = state.projectPersisted && project.id === state.projectId;
      const updated = new Date(project.updatedAt || Date.now());
      const when = Number.isNaN(updated.getTime()) ? "RECENT" : updated.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const accent = LOOK_COLORS[order % LOOK_COLORS.length];
      const playhead = 18 + (project.id.charCodeAt(0) || 0) % 58;
      return `<div class="cut-project-card${current ? " current" : ""}" role="button" tabindex="0" data-project-id="${esc(project.id)}" style="--card-accent:${accent};--card-playhead:${playhead}%;animation-delay:${Math.min(order * 35, 280)}ms"><button class="cut-project-del" type="button" data-delete-project="${esc(project.id)}" title="Delete project" aria-label="Delete ${esc(project.name || "project")}">&times;</button><div class="cut-project-art" aria-hidden="true"></div>${current ? '<span class="cut-project-current">OPEN NOW</span>' : ""}<div class="cut-project-info"><b>${esc(project.name || "Untitled edit")}</b><span>${esc(project.ratio || "CUSTOM")} · ${esc(project.clips || 0)} CLIPS · ${esc(when)}</span></div></div>`;
    }).join("") : '<div class="cut-project-empty">Your saved projects will appear here.</div>';
  }

  function openProjectMenu() {
    persist();
    stopLivePlayback();
    cancelAnimationFrame(playheadFrame);
    playheadFrame = 0;
    renderProjectMenu();
    $("cutProjectMenu").classList.remove("hidden");
    $("cutMenuOpen").setAttribute("aria-expanded", "true");
    $("cutNewProject").focus({ preventScroll: true });
  }

  function closeProjectMenu(returnToEditor = true) {
    if (returnToEditor && state.project && !state.projectPersisted) {
      state.projectPersisted = true;
      persist();
    }
    $("cutProjectMenu").classList.add("hidden");
    $("cutMenuOpen").setAttribute("aria-expanded", "false");
  }

  function open() {
    window.CapriDev?.close?.();
    document.body.classList.remove("dev-open");
    document.body.classList.add("cut-open");
    document.body.style.overflow = "hidden";
    toggleInspector(false);
    screen.classList.remove("hidden");
    restore();
    state.selected = null;
    state.playhead = 0;
    renderAll();
    loadOutput();
    openProjectMenu();
    schedulePreview();
  }

  function close() {
    persist();
    toggleInspector(false);
    closeProjectMenu(false);
    clearPreview();
    screen.classList.add("hidden");
    $("cutExportSheet").classList.add("hidden");
    document.body.classList.remove("cut-open");
    document.body.style.removeProperty("overflow");
    window.capriAppResume?.();
  }

  screen.addEventListener("click", (event) => {
    const removeTrans = event.target.closest("[data-remove-trans-idx]");
    if (removeTrans) {
      const idx = Number(removeTrans.dataset.removeTransIdx);
      const item = selectedItem();
      if (item && item.kind !== "audio") {
        commit(() => {
          const list = normalizeTransitionInstances(item);
          if (idx >= 0 && idx < list.length) {
            list.splice(idx, 1);
            list.forEach((t, i) => { t.order = i; });
            item.transitions = list;
            syncTransitionMirror(item);
          }
        });
      }
      return;
    }
    const transToggle = event.target.closest("[data-trans-toggle]");
    if (transToggle) {
      const idx = Number(transToggle.dataset.transToggle);
      const item = selectedItem();
      if (item && item.kind !== "audio") {
        commit(() => {
          const list = normalizeTransitionInstances(item);
          if (idx >= 0 && idx < list.length) {
            list[idx].enabled = list[idx].enabled === false;
            item.transitions = list;
            syncTransitionMirror(item);
          }
        });
      }
      return;
    }
    const stackSelect = event.target.closest("[data-stack-select]");
    if (stackSelect) {
      const item = selectedItem();
      if (item && item.kind !== "audio") {
        const inst = normalizeEffectStack(item)[Number(stackSelect.dataset.stackSelect)];
        if (inst) {
          state.selected = { kind: "look-seg", id: item.id, effectUid: inst.uid };
          renderAll();
        }
      }
      return;
    }
    const fxBtn = event.target.closest("[data-fxinst-toggle], [data-fxinst-dup], [data-fxinst-del], [data-fxinst-up], [data-fxinst-down], [data-fxinst-reset]");
    if (fxBtn) {
      const item = selectedItem();
      if (item && item.kind !== "audio") {
        const action = fxBtn.hasAttribute("data-fxinst-toggle") ? "toggle" : fxBtn.hasAttribute("data-fxinst-dup") ? "dup" : fxBtn.hasAttribute("data-fxinst-del") ? "del" : fxBtn.hasAttribute("data-fxinst-reset") ? "reset" : fxBtn.hasAttribute("data-fxinst-up") ? "up" : "down";
        commit(() => {
          const stack = normalizeEffectStack(item);
          let idx = stack.findIndex((e) => e.uid === state.selected?.effectUid);
          if (idx < 0) {
            const resolved = selectedEffectInstance(item);
            idx = resolved ? stack.findIndex((e) => e.uid === resolved.uid) : -1;
          }
          if (idx < 0) return;
          if (action === "toggle") stack[idx].enabled = stack[idx].enabled === false;
          else if (action === "reset") { stack[idx].amount = 1; stack[idx].parameters = {}; }
          else if (action === "up" && idx > 0) [stack[idx - 1], stack[idx]] = [stack[idx], stack[idx - 1]];
          else if (action === "down" && idx < stack.length - 1) [stack[idx + 1], stack[idx]] = [stack[idx], stack[idx + 1]];
          else if (action === "dup") {
            const copy = { ...stack[idx], uid: uid("fx"), parameters: { ...stack[idx].parameters } };
            stack.splice(idx + 1, 0, copy);
            state.selected.effectUid = copy.uid;
          } else if (action === "del") {
            stack.splice(idx, 1);
            const next = stack[idx] || stack[stack.length - 1] || null;
            state.selected.effectUid = next ? next.uid : "";
          }
          stack.forEach((e, i) => { e.order = i; });
          item.effects = stack;
          syncEffectMirror(item);
        });
      }
      return;
    }
    const stackToggle = event.target.closest("[data-stack-toggle]");
    const stackUp = event.target.closest("[data-stack-up]");
    const stackDown = event.target.closest("[data-stack-down]");
    const stackDup = event.target.closest("[data-stack-dup]");
    const stackDel = event.target.closest("[data-stack-del]");
    const stackBtn = stackToggle || stackUp || stackDown || stackDup || stackDel;
    if (stackBtn) {
      const item = selectedItem();
      if (item && item.kind !== "audio") {
        const stack = normalizeEffectStack(item);
        const idx = Number(stackBtn.dataset.stackToggle ?? stackBtn.dataset.stackUp ?? stackBtn.dataset.stackDown ?? stackBtn.dataset.stackDup ?? stackBtn.dataset.stackDel);
        if (idx >= 0 && idx < stack.length) {
          const before = snapshot();
          if (stackToggle) stack[idx].enabled = !stack[idx].enabled;
          else if (stackUp && idx > 0) [stack[idx - 1], stack[idx]] = [stack[idx], stack[idx - 1]];
          else if (stackDown && idx < stack.length - 1) [stack[idx + 1], stack[idx]] = [stack[idx], stack[idx + 1]];
          else if (stackDup) stack.splice(idx + 1, 0, { ...stack[idx], uid: uid("fx"), parameters: { ...stack[idx].parameters } });
          else if (stackDel) stack.splice(idx, 1);
          stack.forEach((e, i) => { e.order = i; });
          item.effects = stack;
          syncEffectMirror(item);
          pushHistory(before);
          persist();
          renderAll();
          applyLivePreviewStyle();
        }
      }
      return;
    }
    const fav = event.target.closest("[data-fav-id]");
    if (fav) {
      event.stopPropagation();
      const set = readFavs();
      const id = fav.dataset.favId;
      if (set.has(id)) set.delete(id); else set.add(id);
      writeFavs(set);
      document.querySelectorAll(`[data-fav-id="${CSS.escape(id)}"]`).forEach((el) => el.classList.toggle("on", set.has(id)));
      filterPresetPane(fav.closest(".cut-tool-pane"));
      return;
    }
    const gen = event.target.closest("[data-generator]");
    if (gen && window.capriCut?.generate) {
      const id = gen.dataset.generator;
      $("cutTimelineStatus").textContent = "GENERATING CLIP...";
      window.capriCut.generate(id, 4, state.project.width || 1280, state.project.height || 720).then(async (res) => {
        if (!res?.ok) return;
        const thumb = await window.capriCut.thumbnail(res.path).catch(() => ({ dataUrl: "" }));
        const asset = { id: uid("asset"), ...res, thumbnail: thumb.dataUrl || "" };
        state.assets.push(asset);
        const clip = makeClip(asset);
        commit(() => state.project.clips.push(clip));
        select("clip", clip.id);
      }).catch(() => { $("cutTimelineStatus").textContent = "GENERATOR FAILED"; });
      return;
    }
    const tool = event.target.closest("[data-cut-tool]");
    if (tool) {
      document.querySelectorAll("[data-cut-tool]").forEach((el) => el.classList.toggle("active", el === tool));
      document.querySelectorAll("[data-cut-pane]").forEach((el) => el.classList.toggle("active", el.dataset.cutPane === tool.dataset.cutTool));
    }
    const add = event.target.closest("[data-add-asset]");
    if (add) { event.stopPropagation(); addAsset(add.dataset.addAsset); return; }
    const rem = event.target.closest("[data-remove-asset]");
    if (rem) {
      event.stopPropagation();
      const id = rem.dataset.removeAsset;
      state.assets = state.assets.filter((a) => a.id !== id);
      persist();
      renderMedia();
      return;
    }
    const asset = event.target.closest("[data-asset-id]");
    if (asset) { addAsset(asset.dataset.assetId); return; }
    const textPreset = event.target.closest("[data-text-preset]");
    if (textPreset) addText(textPreset.dataset.textPreset);
    const textStyle = event.target.closest("[data-text-style]");
    if (textStyle) quickTextStyle(textStyle.dataset.textStyle);
    const effect = event.target.closest("[data-effect]");
    if (effect) applyEffect(effect.dataset.effect, null, "effect");
    const filter = event.target.closest("[data-filter]");
    if (filter) applyEffect(filter.dataset.filter, null, "filter");
    const transition = event.target.closest("[data-transition]");
    if (transition) applyTransition(transition.dataset.transition);
    const audioTool = event.target.closest("[data-audio-tool]");
    if (audioTool) applyAudioTool(audioTool.dataset.audioTool);
    const ratio = event.target.closest("[data-ratio]");
    if (ratio) setRatio(ratio.dataset.ratio);
    const look = event.target.closest("[data-look-id]");
    if (look) { select("look", look.dataset.lookId); return; }
    const lookSeg = event.target.closest("[data-look-clip-id]");
    if (lookSeg) {
      const owner = findItem(lookSeg.dataset.lookClipId, "clip");
      if (owner) {
        const entry = { kind: "look-seg", id: owner.id, effectUid: lookSeg.dataset.effectUid || "" };
        state.selected = entry;
        if (event.ctrlKey || event.metaKey) toggleMultiEntry(entry);
        else clearMultiSelection();
      } else state.selected = null;
      renderAll();
      return;
    }
    const transMarker = event.target.closest("[data-transition-clip-id]");
    if (transMarker) {
      const tClip = findItem(transMarker.dataset.transitionClipId, "clip");
      if (tClip) {
        const tList = normalizeTransitionInstances(tClip);
        const firstEnabled = tList.find((t) => t.enabled !== false) || tList[0];
        const entry = { kind: "transition", id: tClip.id, transitionUid: firstEnabled ? firstEnabled.uid : "" };
        state.selected = entry;
        if (event.ctrlKey || event.metaKey) toggleMultiEntry(entry);
        else clearMultiSelection();
        renderAll();
      }
      return;
    }
    const clip = event.target.closest("[data-clip-id], [data-text-id], [data-audio-id]");
    if (clip) {
      const selKind = clip.dataset.textId ? "text" : "clip";
      const selId = clip.dataset.textId || clip.dataset.clipId || clip.dataset.audioId || "";
      if (selId && findItem(selId, selKind)) {
        if (event.ctrlKey || event.metaKey) {
          const entry = { kind: selKind, id: selId };
          state.selected = entry;
          toggleMultiEntry(entry);
          renderAll();
        } else select(selKind, selId);
      }
    }
    const suggestion = event.target.closest("[data-suggest]");
    if (suggestion) applySuggestion(suggestion.closest("[data-suggestion-id]").dataset.suggestionId, suggestion.dataset.suggest);
    const trackSetBtn = event.target.closest("[data-track-set]");
    if (trackSetBtn) {
      const item = selectedItem();
      if (item && item.kind !== "audio") moveClipToTrack(item, Number(trackSetBtn.dataset.trackSet));
      return;
    }
    const trackAddBtn = event.target.closest("[data-track-add]");
    if (trackAddBtn) { addVideoTrack(); return; }
    const action = event.target.closest("[data-action]");
    if (action?.dataset.action === "choose-output") chooseOutput();
    if (action?.dataset.action === "clear-text-bg") {
      const item = selectedItem();
      if (item && state.selected?.kind === "text") commit(() => { item.backgroundAlpha = 0; });
    }
    if (action?.dataset.action === "center-item") {
      const item = selectedItem();
      if (!item) return;
      commit(() => {
        if (state.selected?.kind === "text") { item.x = 0.5; item.y = 0.5; item.position = "middle"; }
        else if (item.kind !== "audio") {
          item.effectSettings = normalizeEffectSettings({ ...item, effectSettings: { ...normalizeEffectSettings(item), x: 0, y: 0 } });
        }
      });
    }
    if (action?.dataset.action === "reset-transform") {
      const item = selectedItem();
      if (!item) return;
      commit(() => {
        if (state.selected?.kind === "text") { item.x = 0.5; item.y = 0.5; item.position = "middle"; item.size = 44; }
        else if (item.kind !== "audio") {
          item.effectSettings = normalizeEffectSettings({ ...item, effectSettings: { ...normalizeEffectSettings(item), x: 0, y: 0, scale: 1, rotation: 0 } });
        }
      });
    }
    if (action?.dataset.action === "select-clip-owner") {
      const owner = selectedItem();
      if (owner) select("clip", owner.id);
    }
    if (action?.dataset.action === "toggle-transition") {
      const clip = selectedItem();
      if (clip && clip.kind !== "audio") commit(() => {
        const list = normalizeTransitionInstances(clip);
        const inst = (state.selected?.transitionUid && list.find((t) => t.uid === state.selected.transitionUid)) || list.find((t) => t.enabled !== false) || list[0];
        if (inst) { inst.enabled = inst.enabled === false; clip.transitions = list; syncTransitionMirror(clip); }
      });
    }
    if (action?.dataset.action === "preview-transition") {
      const clip = selectedItem();
      if (clip && clip.kind !== "audio") {
        const list = normalizeTransitionInstances(clip);
        const inst = (state.selected?.transitionUid && list.find((t) => t.uid === state.selected.transitionUid)) || list.find((t) => t.enabled !== false) || list[0];
        if (inst) testTransitionPreview(inst.id);
      }
    }
    if (action?.dataset.action === "dup-transition") duplicateTransitionInstance();
    if (action?.dataset.action === "del-transition") deleteSelected();
    if (action?.dataset.action === "dup-selected") duplicateSelected();
    if (action?.dataset.action === "del-selected") deleteSelected();
    if (action?.dataset.action === "attach-look") {
      const target = action.closest("#cutInspectorBody").querySelector("[data-look-target]")?.value;
      if (state.selected?.kind === "look") attachLook(state.selected.id, target);
    }
  });

  $("cutInspectorBody").addEventListener("focusin", (event) => {
    if (event.target.matches("[data-prop]")) state.editBefore = snapshot();
  });
  $("cutInspectorBody").addEventListener("input", (event) => {
    const fxInst = event.target.closest("[data-effect-instance]");
    if (fxInst) {
      const clip = selectedItem();
      if (!clip || clip.kind === "audio") return;
      const inst = selectedEffectInstance(clip);
      if (!inst) return;
      if (!state.editBefore) state.editBefore = snapshot();
      const totalDur = Math.max(0.1, clipDuration(clip));
      const fieldName = fxInst.dataset.effectInstance;
      if (fieldName === "amount") inst.amount = clamp(Number(fxInst.value) / 100, 0, 1, 1);
      else if (fieldName === "start") {
        const end = inst.start + inst.duration;
        let start = clamp(Number(fxInst.value), 0, Math.max(0, totalDur - 0.1), 0);
        let duration = end - start;
        if (duration < 0.1) { start = clamp(end - 0.1, 0, Math.max(0, totalDur - 0.1), 0); duration = 0.1; }
        inst.start = Number(start.toFixed(2));
        inst.duration = Number(duration.toFixed(2));
      } else if (fieldName === "duration") {
        inst.duration = clamp(Number(fxInst.value), 0.1, Math.max(0.1, totalDur - inst.start), 0.1);
      }
      syncEffectMirror(clip);
      const out = fxInst.parentElement.querySelector("output");
      if (out) out.textContent = fieldName === "amount" ? String(Math.round(inst.amount * 100)) : Number(fieldName === "start" ? inst.start : inst.duration).toFixed(1);
      renderTimeline();
      renderPlayhead();
      renderActiveLook();
      applyLivePreviewStyle();
      if (!$("cutPreview")?.src) schedulePreview();
      return;
    }
    const trInst = event.target.closest("[data-transition-instance]");
    if (trInst) {
      const clip = selectedItem();
      if (!clip || clip.kind === "audio") return;
      const list = normalizeTransitionInstances(clip);
      const inst = (state.selected?.transitionUid && list.find((t) => t.uid === state.selected.transitionUid)) || list.find((t) => t.enabled !== false) || list[0];
      if (!inst) return;
      if (!state.editBefore) state.editBefore = snapshot();
      const bounds = clipTransitionBounds(clip);
      inst.duration = clamp(Number(trInst.value), 0.05, bounds.maxDuration || 1.5, 0.05);
      inst.start = clamp(inst.start, -inst.duration, -0.05, -inst.duration);
      clip.transitions = list;
      syncTransitionMirror(clip);
      const out = trInst.parentElement.querySelector("output");
      if (out) out.textContent = `${Number(inst.duration).toFixed(2)}s`;
      renderTimeline();
      return;
    }
    const stackAmount = event.target.closest("[data-stack-amount]");
    if (stackAmount) {
      const item = selectedItem();
      if (!item || item.kind === "audio") return;
      const idx = Number(stackAmount.dataset.stackAmount);
      const stack = normalizeEffectStack(item);
      if (idx >= 0 && idx < stack.length) {
        if (!state.editBefore) state.editBefore = snapshot();
        const pct = clamp(Number(stackAmount.value), 0, 100, 100);
        stack[idx].amount = pct / 100;
        item.effects = stack;
        syncEffectMirror(item);
        const out = stackAmount.parentElement?.querySelector("output");
        if (out) out.textContent = `${Math.round(pct)}%`;
        applyLivePreviewStyle();
      }
      return;
    }
    const input = event.target.closest("[data-prop]");
    if (!input) return;
    const item = selectedItem();
    const prop = input.dataset.prop;
    if (!item && !["width", "height", ...Object.keys(BACKGROUND_PROPS)].includes(prop)) return;
    if (!state.editBefore) state.editBefore = snapshot();
    const value = input.type === "checkbox" ? input.checked : input.type === "range" || input.type === "number" ? Number(input.value) : input.value;
    if (BACKGROUND_PROPS[prop]) {
      state.project.background = normalizeBackground({ ...state.project.background, [BACKGROUND_PROPS[prop]]: value });
    } else if (!item) {
      state.project[prop] = prop === "width" ? clamp(value || 1280, 320, 3840, 1280) : prop === "height" ? clamp(value || 720, 180, 2160, 720) : value;
      if (prop === "width" || prop === "height") input.value = String(state.project[prop]);
      state.project.ratio = "CUSTOM";
    } else if (prop === "transitionStyle") {
      // Append-only: picking a transition stacks it on this join. The
      // select resets to the Hard Cut placeholder, it never replaces.
      if (value && value !== "cut") addTransitionInstance(item, value);
      input.value = "cut";
    } else if (prop === "transitionDuration") {
      const bounds = clipTransitionBounds(item);
      const duration = clamp(value, 0.05, bounds.maxDuration || 1.5, 0.05);
      const start = clamp(item.transition?.start ?? -duration, -duration, -0.05, -duration);
      item.transition = {
        style: item.transition?.style || "cut",
        styles: Array.isArray(item.transition?.styles) ? item.transition.styles : [],
        duration,
        start,
      };
      normalizeTransitionInstances(item).forEach((t) => { t.duration = duration; t.start = start; });
      syncTransitionMirror(item);
    } else if (prop === "transitionStart") {
      const duration = clipTransitionBounds(item).duration || transitionDuration(item);
      const start = clamp(value, -duration, -0.05, -duration);
      item.transition = { ...item.transition, duration, start };
      normalizeTransitionInstances(item).forEach((t) => { t.duration = duration; t.start = start; });
      syncTransitionMirror(item);
    } else if (prop === "effect") {
      if (state.selected.kind === "look") {
        // A detached look is a single preset by definition.
        item.effect = EFFECT_IDS.has(value) ? value : "none";
        item.effectSettings = { ...EFFECT_SETTING_DEFAULTS, duration: clipDuration(item) };
        item.duration = clipDuration(item);
      } else if (value && value !== "none" && EFFECT_IDS.has(value)) {
        // Append-only on clips: this select adds to the stack, it must
        // never replace the instances already there.
        addEffectInstance(item, value, "effect");
        input.value = "none";
      }
    } else if (prop === "effectAmount") {
      item.effectAmount = clamp(value / 100, 0, 1, 1);
      if (state.selected.kind !== "look") {
        const primary = primaryEffectInstance(item);
        if (primary) primary.amount = item.effectAmount;
      }
    }
    else if (state.selected.kind === "look" && prop === "effectDuration") {
      item.duration = clamp(value, 0.1, 3600, 5);
      item.effectSettings = { ...normalizeEffectSettings(item), duration: item.duration };
    } else if (EFFECT_SETTING_PROPS.has(prop)) {
      const current = normalizeEffectSettings(item);
      const total = clipDuration(item);
      const patch = {};
      if (prop === "effectStart") {
        const end = current.start + current.duration;
        let start = clamp(value, 0, Math.max(0, total - 0.1), 0);
        let duration = end - start;
        if (duration < 0.1) { start = clamp(end - 0.1, 0, Math.max(0, total - 0.1), 0); duration = 0.1; }
        patch.start = start;
        patch.duration = duration;
      } else if (prop === "effectDuration") patch.duration = clamp(value, 0.1, total - current.start, total - current.start);
      else patch[{ effectScale: "scale", effectX: "x", effectY: "y", effectRotation: "rotation", effectOpacity: "opacity", effectMotion: "motion", effectSpeed: "speed" }[prop]] = value;
      item.effectSettings = normalizeEffectSettings({ ...item, effectSettings: { ...current, ...patch } });
      if ((prop === "effectStart" || prop === "effectDuration") && state.selected.kind !== "look") {
        // Legacy timing sliders edit the primary instance (they mirror it).
        const primary = primaryEffectInstance(item);
        if (primary) {
          primary.start = item.effectSettings.start;
          primary.duration = item.effectSettings.duration;
        }
      }
    } else if (prop === "position") { item.position = value; item.y = value === "top" ? 0.18 : value === "middle" ? 0.5 : 0.82; }
    else {
      item[prop] = value;
      if (prop === "duration") item.duration = clamp(value, 0.1, 3600, 5);
      if (prop === "start" && state.selected.kind === "look") item.start = clamp(value, 0, 36000, 0);
      if (prop === "duration" || prop === "speed") {
        item.effectSettings = normalizeEffectSettings(item);
        if (state.selected.kind !== "look") clampEffectInstances(item);
      }
    }
    const output = input.parentElement.parentElement.querySelector(`[data-output="${prop}"]`);
    let displayValue = value;
    if (EFFECT_SETTING_PROPS.has(prop)) displayValue = item.effectSettings[prop.slice(6).toLowerCase()];
    else if (prop === "transitionDuration") displayValue = clipTransitionBounds(item).duration;
    else if (prop === "transitionStart") displayValue = clipTransitionBounds(item).start;
    else if (BACKGROUND_PROPS[prop]) displayValue = state.project.background[BACKGROUND_PROPS[prop]];
    if (input.type === "range") input.value = String(displayValue);
    if (output) output.textContent = prop === "effectAmount" ? String(Math.round(item.effectAmount * 100)) : Number(displayValue).toFixed(input.step && Number(input.step) < 0.1 ? 2 : 1);
    renderTimeline();
    renderPlayhead();
    renderActiveLook();
    applyLivePreviewStyle();
    const liveOnly = ["effect", "effectAmount", "effectScale", "effectX", "effectY", "effectRotation", "effectOpacity", "brightness", "contrast", "saturation"].includes(prop);
    if (!liveOnly || !$("cutPreview")?.src) schedulePreview();
  });
  $("cutInspectorBody").addEventListener("change", (event) => {
    if (event.target.matches("[data-stack-amount]") || event.target.matches("[data-effect-instance]")) { commitInspectorEdit(true); return; }
    if (!event.target.matches("[data-prop]")) return;
    commitInspectorEdit(true);
  });
  $("cutInspectorBody").addEventListener("focusout", () => { commitInspectorEdit(false); });

  let timelineScrubbing = false;
  let scrubPointerId = -1;
  let scrubResume = false;
  const seekFromTimeline = (event) => {
    const rect = $("cutTimelineInner").getBoundingClientRect();
    let targetTime = (event.clientX - rect.left - 62) / PX_PER_SECOND;
    if (snapEnabled) {
      const snapSec = 8 / PX_PER_SECOND;
      const edges = [0, projectDuration()];
      visualClips().forEach((_, i) => {
        const s = visualStart(i);
        edges.push(s, s + clipDuration(visualClips()[i]));
      });
      for (const edge of edges) {
        if (Math.abs(targetTime - edge) <= snapSec) { targetTime = edge; break; }
      }
    }
    seekTo(targetTime);
  };
  const finishTimelineScrub = (event, resume = true) => {
    if (!timelineScrubbing || (event && Number.isFinite(event.pointerId) && event.pointerId !== scrubPointerId)) return;
    const pointerId = scrubPointerId;
    timelineScrubbing = false;
    scrubPointerId = -1;
    $("cutPlayhead").classList.remove("dragging");
    $("cutTimelineInner").classList.remove("scrubbing");
    document.body.classList.remove("cut-scrubbing");
    try { $("cutTimelineInner").releasePointerCapture(pointerId); } catch { /* already released */ }
    if (scrubResume) resumeLivePlayback();
    scrubResume = false;
  };
  // Clicking the playhead itself starts a scrub; also select whatever
  // object sits under the playhead so segments near it stay clickable
  // (the playhead paints above them and would otherwise swallow the hit).
  function selectObjectUnderPoint(x, y) {
    const ph = $("cutPlayhead");
    const prev = ph ? ph.style.pointerEvents : "";
    if (ph) ph.style.pointerEvents = "none";
    const el = document.elementFromPoint(x, y);
    if (ph) ph.style.pointerEvents = prev;
    if (!el || !el.closest) return;
    const seg = el.closest(".cut-look-segment");
    if (seg) {
      const lookId = seg.dataset.lookId || "";
      if (lookId) { if (findItem(lookId, "look")) state.selected = { kind: "look", id: lookId }; }
      else {
        const clip = findItem(seg.dataset.clipId || "", "clip");
        if (clip) {
          const segUid = seg.dataset.effectUid || "";
          const inst = segUid ? normalizeEffectStack(clip).find((e) => e.uid === segUid) : null;
          const prim = inst || primaryEffectInstance(clip);
          state.selected = { kind: "look-seg", id: clip.id, effectUid: prim ? prim.uid : segUid };
        }
      }
      renderTimeline(); renderInspector(); return;
    }
    const marker = el.closest(".cut-transition-marker");
    if (marker?.dataset.clipId && findItem(marker.dataset.clipId, "clip")) {
      const mClip = findItem(marker.dataset.clipId, "clip");
      const mList = normalizeTransitionInstances(mClip);
      const mFirst = mList.find((t) => t.enabled !== false) || mList[0];
      state.selected = { kind: "transition", id: marker.dataset.clipId, transitionUid: mFirst ? mFirst.uid : "" };
      renderTimeline(); renderInspector(); return;
    }
    const clipEl = el.closest(".cut-clip");
    if (clipEl) {
      const kind = clipEl.dataset.textId ? "text" : "clip";
      const id = clipEl.dataset.textId || clipEl.dataset.clipId || clipEl.dataset.audioId || "";
      if (id && findItem(id, kind)) { state.selected = { kind, id }; renderTimeline(); renderInspector(); }
    }
  }
  $("cutTimelineInner").addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.target.closest(".cut-clip, .cut-look-segment, .cut-transition-marker, .cut-clip-handle")) return;
    if (event.target.closest(".cut-playhead")) selectObjectUnderPoint(event.clientX, event.clientY);
    // Marquee candidate: press on empty lane background (not the ruler,
    // not the playhead) may become a box selection; a plain click still
    // seeks on release, exactly as before.
    const marqueeLane = event.target.closest("#cutVideoTrack, #cutLookTrack, #cutTextTrack, #cutAudioTrack");
    if (marqueeLane && !event.target.closest(".cut-playhead")) {
      marqueeDrag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, active: false };
      try { $("cutTimelineInner").setPointerCapture(event.pointerId); } catch { /* capture unavailable */ }
      return;
    }
    event.preventDefault();
    timelineScrubbing = true;
    scrubPointerId = event.pointerId;
    scrubResume = liveState.playing;
    if (scrubResume) pauseLiveMedia();
    $("cutPlayhead").classList.toggle("dragging", Boolean(event.target.closest(".cut-playhead")));
    $("cutTimelineInner").classList.add("scrubbing");
    document.body.classList.add("cut-scrubbing");
    try { $("cutTimelineInner").setPointerCapture(event.pointerId); } catch { /* capture unavailable */ }
    seekFromTimeline(event);
  });
  $("cutTimelineInner").addEventListener("pointermove", (event) => {
    if (marqueeDrag && event.pointerId === marqueeDrag.pointerId) {
      const dx = event.clientX - marqueeDrag.startX;
      const dy = event.clientY - marqueeDrag.startY;
      if (!marqueeDrag.active && Math.hypot(dx, dy) < 4) return;
      event.preventDefault();
      marqueeDrag.active = true;
      let band = $("cutMarqueeBand");
      if (!band) {
        band = document.createElement("div");
        band.id = "cutMarqueeBand";
        band.className = "cut-marquee-band hidden";
        $("cutTimelineInner").appendChild(band);
      }
      const innerRect = $("cutTimelineInner").getBoundingClientRect();
      band.style.left = (Math.min(marqueeDrag.startX, event.clientX) - innerRect.left) + "px";
      band.style.top = (Math.min(marqueeDrag.startY, event.clientY) - innerRect.top) + "px";
      band.style.width = Math.abs(dx) + "px";
      band.style.height = Math.abs(dy) + "px";
      band.classList.remove("hidden");
      paintMultiSelection(marqueeHits(marqueeDrag.startX, marqueeDrag.startY, event.clientX, event.clientY));
      return;
    }
    if (!timelineScrubbing || event.pointerId !== scrubPointerId) return;
    event.preventDefault();
    seekFromTimeline(event);
  });
  $("cutTimelineInner").addEventListener("pointerup", (event) => { if (marqueeDrag && event.pointerId === marqueeDrag.pointerId) finishMarquee(event); else finishTimelineScrub(event); });
  $("cutTimelineInner").addEventListener("pointercancel", (event) => { if (marqueeDrag && event.pointerId === marqueeDrag.pointerId) finishMarquee(event, true); else finishTimelineScrub(event, false); });
  $("cutTimelineInner").addEventListener("lostpointercapture", (event) => { if (marqueeDrag && event.pointerId === marqueeDrag.pointerId) finishMarquee(event, true); else finishTimelineScrub(event, false); });
  window.addEventListener("pointerup", (event) => finishTimelineScrub(event));
  window.addEventListener("pointercancel", (event) => finishTimelineScrub(event, false));

  let rangeDrag = null;
  let rangeKeyboard = null;
  const rangeEdgeTime = (clip, type, edge, effectUid = "") => {
    const visuals = visualClips();
    const index = visuals.indexOf(clip);
    if (type === "look") {
      if (index < 0) return num(clip.start) + (edge === "start" ? 0 : num(clip.duration, 5));
      const look = normalizeEffectSettings(clip);
      return visualStart(index) + (edge === "start" ? look.start : look.start + look.duration);
    }
    if (type === "effect") {
      const inst = normalizeEffectStack(clip).find((e) => e.uid === effectUid) || primaryEffectInstance(clip);
      if (!inst || index < 0) return index >= 0 ? visualStart(index) : 0;
      return visualStart(index) + (edge === "start" ? inst.start : inst.start + inst.duration);
    }
    const join = visualStart(index) + clipDuration(clip);
    const bounds = clipTransitionBounds(clip);
    return join + bounds.start + (edge === "end" ? bounds.duration : 0);
  };
  const resizeRangeAt = (clip, type, edge, target, effectUid = "") => {
    const visuals = visualClips();
    const index = visuals.indexOf(clip);
    if (type === "look") {
      const look = normalizeEffectSettings(clip);
      if (index < 0) {
        const start = num(clip.start);
        const end = start + num(clip.duration, 5);
        if (edge === "start") {
          const nextStart = clamp(target, 0, end - 0.1, 0);
          clip.start = nextStart;
          clip.duration = end - nextStart;
        } else {
          clip.duration = clamp(target, start + 0.1, start + 3600, start + 3600) - start;
        }
        clip.effectSettings = { ...look, start: 0, duration: clip.duration };
        return;
      }
      const total = clipDuration(clip);
      const local = target - visualStart(index);
      if (edge === "start") {
        const end = look.start + look.duration;
        const start = clamp(local, 0, end - 0.1, 0);
        clip.effectSettings = { ...look, start, duration: end - start };
      } else {
        const end = clamp(local, look.start + 0.1, total, total);
        clip.effectSettings = { ...look, duration: end - look.start };
      }
      return;
    }
    if (type === "effect") {
      // Resize one instance's own window; only the primary instance also
      // updates the legacy mirror timing.
      const inst = normalizeEffectStack(clip).find((e) => e.uid === effectUid) || primaryEffectInstance(clip);
      if (!inst || index < 0) return;
      const total = clipDuration(clip);
      const local = target - visualStart(index);
      if (edge === "start") {
        const end = inst.start + inst.duration;
        const start = clamp(local, 0, end - 0.1, 0);
        inst.start = Number(start.toFixed(2));
        inst.duration = Number(Math.max(0.1, end - inst.start).toFixed(2));
      } else {
        const end = clamp(local, inst.start + 0.1, total, total);
        inst.duration = Number(Math.max(0.1, end - inst.start).toFixed(2));
      }
      syncEffectMirror(clip);
      return;
    }
    if (index < 0 || index >= visuals.length - 1) return;
    const join = visualStart(index) + clipDuration(clip);
    const bounds = clipTransitionBounds(clip);
    const start = join + bounds.start;
    if (edge === "start") {
      const end = start + bounds.duration;
      const nextStart = clamp(target, end - bounds.maxDuration, end - 0.05, end - 0.05);
      clip.transition = { ...clip.transition, start: nextStart - join, duration: end - nextStart };
    } else {
      const end = clamp(target, start + 0.05, start + bounds.maxDuration, start + bounds.maxDuration);
      clip.transition = { ...clip.transition, start: bounds.start, duration: end - join - bounds.start };
    }
    normalizeTransitionInstances(clip).forEach((t) => { t.duration = clip.transition.duration; t.start = clip.transition.start; });
    syncTransitionMirror(clip);
  };
  const refreshRangeEditor = () => {
    renderTimeline();
    renderInspector();
    renderPlayhead();
    renderActiveLook();
    schedulePreview();
  };
  const finishRangeDrag = (event, cancelled = false) => {
    if (!rangeDrag || (event && Number.isFinite(event.pointerId) && event.pointerId !== rangeDrag.pointerId)) return;
    const active = rangeDrag;
    rangeDrag = null;
    document.body.classList.remove("cut-range-dragging");
    try { $("cutTimelineInner").releasePointerCapture(active.pointerId); } catch { /* already released */ }
    if (cancelled && state.editBefore) {
      state.project = clone(state.editBefore);
      state.editBefore = null;
      persist();
      renderAll();
      schedulePreview();
    } else commitInspectorEdit(true);
  };
  $("cutAddTrack")?.addEventListener("click", () => addVideoTrack());
  $("cutTimelineInner").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-lane-btn]");
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    const key = btn.dataset.laneTrack;
    const act = btn.dataset.laneBtn;
    commit(() => {
      const all = state.project.trackStates = state.project.trackStates || {};
      if (act === "remove") {
        const n = Number(key);
        if (!overlayClips(n).length && videoTrackCount() > 1) {
          delete all[String(n)];
          state.project.videoTracks = Math.max(1, videoTrackCount() - 1);
        }
        return;
      }
      const cur = all[key] || {};
      cur[act] = !cur[act];
      all[key] = cur;
    });
    renderTimeline();
    syncLivePreview();
  }, true);
  $("cutTimelineInner").addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const clipHandle = event.target.closest("[data-clip-handle]");
    if (clipHandle) {
      const edge = clipHandle.dataset.clipHandle;
      const clipEl = clipHandle.closest("[data-clip-id], [data-text-id], [data-audio-id]");
      const kind = clipEl?.dataset.textId ? "text" : "clip";
      const id = clipEl?.dataset.textId || clipEl?.dataset.clipId || clipEl?.dataset.audioId || "";
      const item = findItem(id, kind);
      if (!item) return;
      if (kind === "clip" && isTrackLocked(item)) return;
      event.preventDefault();
      event.stopPropagation();
      if (!state.editBefore) state.editBefore = snapshot();
      rangeDrag = {
        clipId: kind === "clip" ? item.id : "",
        textId: kind === "text" ? item.id : "",
        lookId: "",
        kind,
        type: "trim",
        edge,
        pointerId: event.pointerId,
        startX: event.clientX,
        originStart: num(item.start),
        originSourceStart: num(item.sourceStart),
        originDuration: num(item.duration, 5),
      };
      state.selected = { kind, id: item.id };
      document.body.classList.add("cut-range-dragging");
      try { $("cutTimelineInner").setPointerCapture(event.pointerId); } catch { /* capture unavailable */ }
      renderInspector();
      return;
    }
    const handle = event.target.closest("[data-effect-handle], [data-look-handle], [data-transition-handle]");
    if (!handle) return;
    const type = handle.dataset.effectHandle ? "effect" : handle.dataset.lookHandle ? "look" : "transition";
    const edge = handle.dataset.effectHandle || handle.dataset.lookHandle || handle.dataset.transitionHandle;
    const effectUid = handle.dataset.effectUid || handle.closest("[data-effect-uid]")?.dataset.effectUid || "";
    const lookId = handle.closest("[data-look-id]")?.dataset.lookId || "";
    const clipId = handle.closest("[data-clip-id]")?.dataset.clipId || "";
    const item = lookId ? findItem(lookId, "look") : findItem(clipId, "clip");
    const kind = lookId ? "look" : "clip";
    if (!item || (!lookId && item.kind === "audio") || (type === "transition" && !transitionDuration(item))) return;
    event.preventDefault();
    event.stopPropagation();
    if (!state.editBefore) state.editBefore = snapshot();
    rangeDrag = { clipId: lookId ? "" : item.id, lookId, effectUid, kind, type, edge, pointerId: event.pointerId, origin: rangeEdgeTime(item, type, edge, effectUid), startX: event.clientX };
    state.selected = type === "effect" ? { kind: "look-seg", id: item.id, effectUid } : { kind, id: item.id };
    document.body.classList.add("cut-range-dragging");
    try { $("cutTimelineInner").setPointerCapture(event.pointerId); } catch { /* capture unavailable */ }
    refreshRangeEditor();
  });
  $("cutTimelineInner").addEventListener("pointermove", (event) => {
    if (!rangeDrag || event.pointerId !== rangeDrag.pointerId) return;
    event.preventDefault();
    if (rangeDrag.type === "trim") {
      const item = rangeDrag.textId ? findItem(rangeDrag.textId, "text") : findItem(rangeDrag.clipId, "clip");
      if (!item) return;
      const deltaSec = (event.clientX - rangeDrag.startX) / PX_PER_SECOND;
      if (rangeDrag.kind === "text" || item.kind === "audio" || clipTrack(item) > 0) {
        const speed = (item.kind === "audio" || clipTrack(item) > 0) ? clamp(item.speed, 0.25, 4, 1) : 1;
        const maxDur = item.sourceDuration && (item.kind === "audio" || clipTrack(item) > 0) ? Math.max(0.2, (num(item.sourceDuration) - num(item.sourceStart)) / speed) : 600;
        if (rangeDrag.edge === "start") {
          const end = rangeDrag.originStart + rangeDrag.originDuration / speed;
          const nextStart = clamp(rangeDrag.originStart + deltaSec, 0, end - 0.2);
          item.start = Number(nextStart.toFixed(2));
          item.duration = Number(((end - nextStart) * speed).toFixed(2));
          if (item.kind === "video" && clipTrack(item) > 0) item.sourceStart = Number(clamp(rangeDrag.originSourceStart + (nextStart - rangeDrag.originStart) * speed, 0, 3600).toFixed(2));
        } else {
          item.duration = Number(clamp(rangeDrag.originDuration + deltaSec * speed, 0.2, maxDur * speed).toFixed(2));
        }
      } else {
        const speed = clamp(item.speed, 0.25, 4, 1);
        const maxSource = item.kind === "video" && item.sourceDuration ? Math.max(num(item.sourceDuration), rangeDrag.originSourceStart + rangeDrag.originDuration) : 3600;
        if (rangeDrag.edge === "start") {
          const shift = clamp(deltaSec * speed, -rangeDrag.originSourceStart, rangeDrag.originDuration - 0.1 * speed);
          item.sourceStart = Number((rangeDrag.originSourceStart + shift).toFixed(2));
          item.duration = Number((rangeDrag.originDuration - shift).toFixed(2));
        } else {
          const nextDur = clamp(rangeDrag.originDuration + deltaSec * speed, 0.1 * speed, Math.max(0.1 * speed, maxSource - rangeDrag.originSourceStart));
          item.duration = Number(nextDur.toFixed(2));
        }
        item.effectSettings = normalizeEffectSettings(item);
        clampEffectInstances(item);
      }
      renderTimeline();
      renderInspector();
      renderPlayhead();
      $("cutTimelineStatus").textContent = `TRIM · IN ${formatTime(num(item.sourceStart ?? item.start))} · DUR ${formatTime(clipDuration(item))}`;
      return;
    }
    const item = rangeDrag.lookId ? findItem(rangeDrag.lookId, "look") : findItem(rangeDrag.clipId, "clip");
    if (!item) return;
    resizeRangeAt(item, rangeDrag.type, rangeDrag.edge, rangeDrag.origin + (event.clientX - rangeDrag.startX) / PX_PER_SECOND, rangeDrag.effectUid || "");
    refreshRangeEditor();
  });
  $("cutTimelineInner").addEventListener("pointerup", (event) => finishRangeDrag(event));
  $("cutTimelineInner").addEventListener("pointercancel", (event) => finishRangeDrag(event, true));
  $("cutTimelineInner").addEventListener("lostpointercapture", (event) => finishRangeDrag(event, true));
  window.addEventListener("pointerup", (event) => finishRangeDrag(event));
  window.addEventListener("pointercancel", (event) => finishRangeDrag(event, true));
  $("cutTimelineInner").addEventListener("keydown", (event) => {
    const handle = event.target.closest("[data-effect-handle], [data-look-handle], [data-transition-handle]");
    if (!handle || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const type = handle.dataset.effectHandle ? "effect" : handle.dataset.lookHandle ? "look" : "transition";
    const edge = handle.dataset.effectHandle || handle.dataset.lookHandle || handle.dataset.transitionHandle;
    const effectUid = handle.dataset.effectUid || handle.closest("[data-effect-uid]")?.dataset.effectUid || "";
    const lookId = handle.closest("[data-look-id]")?.dataset.lookId || "";
    const clipId = handle.closest("[data-clip-id]")?.dataset.clipId || "";
    const item = lookId ? findItem(lookId, "look") : findItem(clipId, "clip");
    const kind = lookId ? "look" : "clip";
    if (!item) return;
    if (!state.editBefore) state.editBefore = snapshot();
    state.selected = type === "effect" ? { kind: "look-seg", id: item.id, effectUid } : { kind, id: item.id };
    rangeKeyboard = { clipId: lookId ? "" : item.id, lookId, type, edge };
    const step = (event.shiftKey ? 0.5 : 0.1) * (event.key === "ArrowLeft" ? -1 : 1);
    resizeRangeAt(item, type, edge, rangeEdgeTime(item, type, edge, effectUid) + step, effectUid);
    refreshRangeEditor();
    const selector = lookId ? `[data-look-id="${CSS.escape(item.id)}"]` : `[data-clip-id="${CSS.escape(item.id)}"]`;
    $(type === "look" ? "cutLookTrack" : "cutVideoTrack").querySelector(`${selector} [data-${type}-handle="${edge}"]`)?.focus();
  });
  window.addEventListener("keyup", (event) => {
    if (!rangeKeyboard || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    rangeKeyboard = null;
    commitInspectorEdit(true);
  });

  let draggedClip = "";
  let draggedEffect = "";
  let draggedEffectKind = "effect";
  let draggedTransition = "";
  const previewShell = document.querySelector(".cut-preview-shell");
  // Drop placement: an effect/filer dragged onto the timeline lands where
  // the mouse lets go — its own segment starting at that point and running
  // to the end of that clip, shown live as a ghost segment while dragging
  // ("like it's already loaded") instead of merging into the stack.
  const dropGhost = document.createElement("div");
  dropGhost.className = "cut-look-segment cut-drop-ghost hidden";
  dropGhost.innerHTML = "<span></span>";
  const hideDropGhost = () => dropGhost.classList.add("hidden");
  const trackTimeAt = (trackEl, clientX) => {
    const rect = trackEl.getBoundingClientRect();
    return Math.max(0, (clientX - rect.left) / PX_PER_SECOND);
  };
  const dropPlacement = (trackEl, clientX) => {
    const time = trackTimeAt(trackEl, clientX);
    const laneTrack = trackEl?.dataset?.track ? Number(trackEl.dataset.track) : 0;
    if (laneTrack > 0) {
      const clip = overlayAt(laneTrack, time);
      if (!clip) return null;
      const total = clipDuration(clip);
      const start = clamp(time - num(clip.start), 0, Math.max(0, total - 0.1), 0);
      return { clip, index: -1, clipBase: num(clip.start), start, duration: Math.min(DROP_FX_SECONDS, Math.max(0.1, total - start)) };
    }
    const clip = visualAt(time);
    if (!clip) return null;
    const visuals = visualClips();
    const index = visuals.indexOf(clip);
    if (index < 0) return null;
    const total = clipDuration(clip);
    const start = clamp(time - visualStart(index), 0, Math.max(0, total - 0.1), 0);
    return { clip, index, clipBase: visualStart(index), start, duration: Math.min(DROP_FX_SECONDS, Math.max(0.1, total - start)) };
  };
  const updateDropGhost = (trackEl, clientX) => {
    if (!draggedEffect) { hideDropGhost(); return; }
    const placement = dropPlacement(trackEl, clientX);
    if (!placement) { hideDropGhost(); return; }
    const lane = $("cutLookTrack");
    if (!lane) { hideDropGhost(); return; }
    if (!dropGhost.isConnected) lane.appendChild(dropGhost);
    const preset = EFFECTS.find((entry) => entry.id === draggedEffect);
    dropGhost.querySelector("span").textContent = preset?.label || draggedEffect;
    dropGhost.style.left = `${((placement.clipBase ?? visualStart(placement.index)) + placement.start) * PX_PER_SECOND}px`;
    dropGhost.style.width = `${Math.max(14, placement.duration * PX_PER_SECOND)}px`;
    dropGhost.classList.remove("hidden");
  };
  const clearDropFeedback = () => {
    hideDropGhost();
    $("cutEffectDrop").classList.add("hidden");
    $("cutEffectDrop").setAttribute("aria-hidden", "true");
    previewShell.classList.remove("effect-drop-target");
    document.querySelectorAll(".effect-drop-target").forEach((item) => item.classList.remove("effect-drop-target"));
  };
  const showPreviewDrop = () => {
    const transition = Boolean(draggedTransition);
    $("cutEffectDrop").querySelector("b").textContent = transition ? "DROP TRANSITION HERE" : "DROP LOOK HERE";
    $("cutEffectDrop").querySelector("span").textContent = transition ? "Joins the current clip to the next one" : "Applies to the selected video or image clip";
    $("cutEffectDrop").classList.remove("hidden");
    $("cutEffectDrop").setAttribute("aria-hidden", "false");
    previewShell.classList.add("effect-drop-target");
  };
  const dropEffectOnPreview = (effect, fraction = null) => {
    const selected = selectedItem();
    if (state.selected?.kind === "look") { applyEffect(effect); return; }
    const clip = selected && selected.kind !== "audio" && ["clip", "look-seg", "transition"].includes(state.selected?.kind) ? selected : visualAt(state.playhead) || visualClips()[0];
    if (!clip) {
      $("cutAnalysisText").textContent = "Add a video or image clip, then drop an effect on the preview.";
      return;
    }
    // Dropped on the preview: land at the matching point inside the clip
    // (left edge = clip start, right edge = clip end), not merged into a
    // full-clip instance.
    const atTime = typeof fraction === "number" && Number.isFinite(fraction)
      ? clamp(fraction, 0, 1, 0) * clipDuration(clip)
      : (() => {
          const idx = visualClips().indexOf(clip);
          return idx >= 0 ? clamp(state.playhead - visualStart(idx), 0, Math.max(0, clipDuration(clip) - 0.1), 0) : null;
        })();
    applyEffect(effect, clip.id, draggedEffectKind, atTime);
  };
  const dropTransitionOnPreview = (style) => {
    const visuals = visualClips();
    if (visuals.length < 2) {
      $("cutAnalysisText").textContent = "Add at least two video or image clips before dropping a transition.";
      return;
    }
    const selected = selectedItem();
    const current = visualAt(state.playhead);
    let clip = selected && selected.kind !== "audio" && visuals.includes(selected) ? selected : current;
    if (!clip || visuals.indexOf(clip) === visuals.length - 1) clip = visuals[visuals.length - 2];
    applyTransition(style, clip.id);
  };

  screen.addEventListener("dragstart", (event) => {
    const card = event.target.closest("[data-effect], [data-filter], [data-transition]");
    if (!card) return;
    draggedClip = "";
    draggedEffect = "";
    draggedEffectKind = "effect";
    draggedTransition = "";
    if (card.dataset.transition) {
      draggedTransition = card.dataset.transition;
      event.dataTransfer.setData(TRANSITION_DRAG_TYPE, draggedTransition);
    } else {
      draggedEffect = card.dataset.effect || card.dataset.filter;
      draggedEffectKind = card.dataset.filter ? "filter" : "effect";
      event.dataTransfer.setData(EFFECT_DRAG_TYPE, draggedEffect);
    }
    const payload = draggedTransition || draggedEffect;
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("text/plain", payload);
    card.classList.add("dragging");
    document.body.classList.add("cut-look-dragging");
  });
  screen.addEventListener("dragend", () => {
    draggedEffect = "";
    draggedTransition = "";
    draggedClip = "";
    document.body.classList.remove("cut-look-dragging");
    document.querySelectorAll(".cut-look.dragging").forEach((card) => card.classList.remove("dragging"));
    clearDropFeedback();
  });

  const acceptsLookDrag = () => Boolean(draggedEffect || draggedTransition);
  previewShell.addEventListener("dragenter", (event) => {
    if (!acceptsLookDrag()) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    showPreviewDrop();
  });
  previewShell.addEventListener("dragover", (event) => {
    if (!acceptsLookDrag()) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    showPreviewDrop();
  });
  previewShell.addEventListener("dragleave", (event) => {
    if (!acceptsLookDrag() || previewShell.contains(event.relatedTarget)) return;
    clearDropFeedback();
  });
  previewShell.addEventListener("drop", (event) => {
    if (!acceptsLookDrag()) return;
    event.preventDefault();
    const effect = draggedEffect || event.dataTransfer.getData(EFFECT_DRAG_TYPE);
    const transition = draggedTransition || event.dataTransfer.getData(TRANSITION_DRAG_TYPE);
    clearDropFeedback();
    if (transition) dropTransitionOnPreview(transition);
    else if (effect) {
      const rect = $("cutPreview")?.getBoundingClientRect();
      const fraction = rect && rect.width ? (event.clientX - rect.left) / rect.width : null;
      dropEffectOnPreview(effect, fraction);
    }
    draggedEffect = "";
    draggedTransition = "";
  });

  $("cutVideoTrack").addEventListener("dragstart", (event) => {
    const clip = event.target.closest(".cut-clip[data-clip-id]");
    if (!clip) return;
    draggedClip = clip.dataset.clipId;
    draggedEffect = "";
    draggedTransition = "";
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", draggedClip);
  });

  for (const track of [$("cutVideoTrack"), $("cutLookTrack")]) {
    track.addEventListener("dragover", (event) => {
      if (!draggedClip && !acceptsLookDrag()) return;
      if (draggedClip && track !== $("cutVideoTrack")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = draggedClip ? "move" : "copy";
      document.querySelectorAll(".effect-drop-target").forEach((item) => item.classList.remove("effect-drop-target"));
      if (acceptsLookDrag()) {
        const target = event.target.closest("[data-transition-clip-id], [data-clip-id]");
        target?.classList.add("effect-drop-target");
        updateDropGhost(track, event.clientX);
      }
    });
    track.addEventListener("dragleave", (event) => {
      if (!track.contains(event.relatedTarget)) clearDropFeedback();
    });
    track.addEventListener("drop", (event) => {
      if (!draggedClip && !acceptsLookDrag()) return;
      event.preventDefault();
      const target = event.target.closest("[data-transition-clip-id], [data-clip-id]");
      const targetId = target?.dataset.transitionClipId || target?.dataset.clipId || "";
      if (draggedEffect || draggedTransition) {
        const effect = draggedEffect || event.dataTransfer.getData(EFFECT_DRAG_TYPE);
        const transition = draggedTransition || event.dataTransfer.getData(TRANSITION_DRAG_TYPE);
        if (transition) {
          if (targetId) applyTransition(transition, targetId);
          else dropTransitionOnPreview(transition);
        } else if (effect) {
          // Place the new instance exactly where the mouse let go: its own
          // segment starting at the drop point (never merged into, or
          // replacing, the instances already on the clip).
          const placement = dropPlacement(track, event.clientX);
          if (placement) {
            // Land exactly where the mouse let go — including drops on a
            // transition marker at a join (placement resolves the clip
            // and local start from the drop position either way).
            applyEffect(effect, placement.clip.id, draggedEffectKind, placement.start);
          } else if (targetId) {
            applyEffect(effect, targetId, draggedEffectKind);
          } else dropEffectOnPreview(effect);
        }
        draggedEffect = "";
        draggedTransition = "";
        clearDropFeedback();
        return;
      }
      const draggedItem = findItem(draggedClip, "clip");
      if (draggedItem && clipTrack(draggedItem) > 0) {
        const atTime = trackTimeAt(track, event.clientX);
        draggedClip = "";
        clearDropFeedback();
        moveClipToTrack(draggedItem, 0, atTime);
        return;
      }
      if (!targetId || targetId === draggedClip) return;
      commit(() => {
        const from = state.project.clips.findIndex((c) => c.id === draggedClip);
        const to = state.project.clips.findIndex((c) => c.id === targetId);
        if (from < 0 || to < 0) return;
        const [moved] = state.project.clips.splice(from, 1);
        state.project.clips.splice(to, 0, moved);
      });
      draggedClip = "";
      clearDropFeedback();
    });
  }

  let playheadFrame = 0;
  const syncPlayheadTicker = () => {
    cancelAnimationFrame(playheadFrame);
    playheadFrame = 0;
    if (!liveState.playing) { renderPlayhead(); return; }
    const tick = () => {
      if (!liveState.playing) { playheadFrame = 0; renderPlayhead(); return; }
      renderPlayhead();
      renderActiveLook();
      playheadFrame = requestAnimationFrame(tick);
    };
    playheadFrame = requestAnimationFrame(tick);
  };
  $("cutPreview").addEventListener("timeupdate", () => {
    if (liveState.playing) return;
    renderPlayhead();
    renderActiveLook();
  });
  $("cutPreview").addEventListener("play", syncPlayheadTicker);
  $("cutPreview").addEventListener("pause", syncPlayheadTicker);
  $("cutPreview").addEventListener("ended", syncPlayheadTicker);
  $("cutPreview").addEventListener("pointerdown", () => {
    const current = visualAt(state.playhead);
    if (current && state.selected?.id !== current.id) select("clip", current.id);
  });
  $("cutPreview").addEventListener("click", togglePlay);
  $("cutSeek").addEventListener("input", (event) => seekTo(Number(event.target.value)));
  document.querySelectorAll("[data-playback]").forEach((button) => button.addEventListener("click", togglePlay));
  $("cutLookAmount").addEventListener("pointerdown", () => { if (!state.editBefore) state.editBefore = snapshot(); });
  $("cutLookAmount").addEventListener("focus", () => { if (!state.editBefore) state.editBefore = snapshot(); });
  $("cutLookAmount").addEventListener("input", (event) => {
    const look = state.lookId ? findItem(state.lookId, "look") : findItem(state.lookClipId, "clip");
    if (!look) return;
    look.effectAmount = clamp(Number(event.target.value) / 100, 0, 1, 1);
    if (!state.lookId) {
      const inst = selectedEffectInstance(look) || primaryEffectInstance(look);
      if (inst) inst.amount = look.effectAmount;
    }
    renderTimeline();
    renderActiveLook();
    schedulePreview();
  });
  $("cutLookAmount").addEventListener("change", () => commitInspectorEdit(true));
  $("cutLookAmount").addEventListener("focusout", () => commitInspectorEdit(false));
  $("cutLookRemove").addEventListener("click", () => {
    if (state.lookId) {
      const id = state.lookId;
      commit(() => { state.project.detachedLooks = state.project.detachedLooks.filter((look) => look.id !== id); });
      return;
    }
    const clip = findItem(state.lookClipId, "clip");
    if (!clip) return;
    commit(() => {
      const stack = normalizeEffectStack(clip);
      const target = selectedEffectInstance(clip) || primaryEffectInstance(clip);
      if (target) {
        const idx = stack.indexOf(target);
        if (idx >= 0) stack.splice(idx, 1);
        clip.effects = stack;
      }
      syncEffectMirror(clip);
    });
  });
  $("cutPlayhead").addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 5 : 1;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") { event.preventDefault(); seekTo(state.playhead + step); }
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") { event.preventDefault(); seekTo(state.playhead - step); }
    if (event.key === "Home") { event.preventDefault(); seekTo(0); }
    if (event.key === "End") { event.preventDefault(); seekTo(projectDuration()); }
  });

  $("cutImport").addEventListener("click", importMedia);
  $("cutImportAudio").addEventListener("click", importMedia);
  $("cutMenuOpen").addEventListener("click", openProjectMenu);
  $("cutMenuClose").addEventListener("click", closeProjectMenu);
  $("cutNewProject").addEventListener("click", createProject);
  $("cutProjectList").addEventListener("click", (event) => {
    const delBtn = event.target.closest("[data-delete-project]");
    if (delBtn) {
      event.stopPropagation();
      const id = delBtn.dataset.deleteProject;
      const index = projectIndex();
      index.projects = index.projects.filter((p) => p.id !== id);
      if (index.activeId === id) index.activeId = index.projects[0]?.id || "";
      writeProjectIndex(index);
      try { localStorage.removeItem(projectStorageKey(id)); } catch {}
      if (state.projectId === id) {
        if (index.projects.length) openProject(index.projects[0].id);
        else createProject();
      } else {
        renderProjectMenu();
      }
      return;
    }
    const card = event.target.closest("[data-project-id]");
    if (card) openProject(card.dataset.projectId);
  });
  $("cutMenuReturn").addEventListener("click", openProjectMenu);
  $("cutMenuCapri").addEventListener("click", close);
  $("cutUndo").addEventListener("click", undo);
  $("cutRedo").addEventListener("click", redo);
  $("cutInspectorToggle").addEventListener("click", () => toggleInspector());
  $("cutSplit").addEventListener("click", splitSelected);
  $("cutReverse").addEventListener("click", reverseSelected);
  $("cutDuplicate").addEventListener("click", duplicateSelected);
  $("cutDelete").addEventListener("click", deleteSelected);
  $("cutOutput").addEventListener("click", chooseOutput);
  $("cutClose").addEventListener("click", close);
  $("cutProjectName").addEventListener("change", (event) => commit(() => { state.project.name = event.target.value.trim() || "Untitled edit"; }));
  $("cutAnalyse").addEventListener("click", analyseVideo);
  $("cutExportOpen").addEventListener("click", openExport);
  $("cutExportCancel").addEventListener("click", closeExport);
  $("cutExportRun").addEventListener("click", runExport);
  $("cutExportOpenFile").addEventListener("click", () => state.exportResult && window.capriCut.open(state.exportResult.path));
  $("cutExportRevealFile").addEventListener("click", () => state.exportResult && window.capriCut.reveal(state.exportResult.path));
  document.querySelectorAll("[data-export-format]").forEach((button) => button.addEventListener("click", () => {
    state.exportFormat = button.dataset.exportFormat;
    document.querySelectorAll("[data-export-format]").forEach((el) => el.classList.toggle("active", el === button));
    $("cutExportRun").textContent = `EXPORT ${state.exportFormat.toUpperCase()}`;
    $("cutExportNote").textContent = state.exportFormat === "mp3" ? "Audio-only MP3 of the finished timeline mix." : "H.264 video with AAC audio, optimized for sharing.";
    $("cutExportOpenFile").disabled = false;
    $("cutExportRevealFile").disabled = false;
  }));

  setupPanelLayout();
  const previewShellEl = document.querySelector(".cut-preview-shell");
  if (previewShellEl && "ResizeObserver" in window) {
    new ResizeObserver(() => layoutPreviewStage()).observe(previewShellEl);
  }
  renderPresetLibraries();

  document.addEventListener("keydown", (event) => {
    if (screen.classList.contains("hidden")) return;
    if (event.key === "Escape" && !$("cutProjectMenu").classList.contains("hidden")) {
      event.preventDefault();
      event.stopPropagation();
      closeProjectMenu();
      return;
    }
    if (!$("cutProjectMenu").classList.contains("hidden") || !$("cutExportSheet").classList.contains("hidden")) return;
    const typing = event.target.matches("input:not([type=\"range\"]):not([type=\"button\"]):not([type=\"checkbox\"]), textarea, select, [contenteditable]");
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      if (typing && !state.editBefore) return;
      event.preventDefault();
      if (state.editBefore) commitInspectorEdit(false);
      event.shiftKey ? redo() : undo();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
      if (typing && !state.editBefore) return;
      event.preventDefault();
      if (state.editBefore) commitInspectorEdit(false);
      redo();
      return;
    }
    if (typing) return;
    if (event.code === "Space" && !event.repeat) { event.preventDefault(); event.stopPropagation(); togglePlay(); }
    if (event.key === "Escape") clearMultiSelection();
    if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); event.stopPropagation(); deleteSelected(); }
    if (((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") || (!event.ctrlKey && !event.metaKey && event.key.toLowerCase() === "s")) {
      event.preventDefault();
      splitSelected();
    }
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "d") {
      event.preventDefault();
      deleteSelected();
    }
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "d") {
      event.preventDefault();
      duplicateSelected();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") {
      event.preventDefault();
      copySelected();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "v") {
      event.preventDefault();
      pasteClipboard();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "x") {
      event.preventDefault();
      copySelected();
      deleteSelected();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "e") {
      event.preventDefault();
      openExport();
    }
    if (!event.ctrlKey && !event.metaKey && event.altKey && event.key === "ArrowLeft") { event.preventDefault(); nudgeSelected(-1); return; }
    if (!event.ctrlKey && !event.metaKey && event.altKey && event.key === "ArrowRight") { event.preventDefault(); nudgeSelected(1); return; }
    if (!event.ctrlKey && !event.metaKey && !event.altKey && event.shiftKey && event.key.toLowerCase() === "z") { event.preventDefault(); $("cutZoomFit")?.click(); return; }
    if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === "q") { event.preventDefault(); rippleTrimSelected("left"); }
    if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === "w") { event.preventDefault(); rippleTrimSelected("right"); }
    if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === "n") { event.preventDefault(); $("cutSnapToggle")?.click(); }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      seekTo(state.playhead - (event.shiftKey ? 1 : 0.1));
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      seekTo(state.playhead + (event.shiftKey ? 1 : 0.1));
    }
    if (event.key === "Home") { event.preventDefault(); seekTo(0); }
    if (event.key === "End") { event.preventDefault(); seekTo(projectDuration()); }
    if (event.key === "=" || event.key === "+") { event.preventDefault(); setTimelineZoom(PX_PER_SECOND + 8); }
    if (event.key === "-" || event.key === "_") { event.preventDefault(); setTimelineZoom(PX_PER_SECOND - 8); }
  });

  function setTimelineZoom(next) {
    PX_PER_SECOND = Math.round(clamp(next, 10, 120, 26));
    const slider = $("cutZoom");
    if (slider) slider.value = String(PX_PER_SECOND);
    renderTimeline();
    renderPlayhead();
  }

  $("cutJumpStart")?.addEventListener("click", () => seekTo(0));
  $("cutJumpEnd")?.addEventListener("click", () => seekTo(projectDuration()));
  $("cutStepBack")?.addEventListener("click", () => seekTo(state.playhead - 0.5));
  $("cutStepFwd")?.addEventListener("click", () => seekTo(state.playhead + 0.5));
  $("cutMuteToggle")?.addEventListener("click", () => {
    const video = $("cutPreview");
    if (!video) return;
    video.muted = !video.muted;
    $("cutMuteToggle").innerHTML = video.muted
      ? `<svg class="cut-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="m22 9-6 6M16 9l6 6" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>`
      : `<svg class="cut-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>`;
    $("cutMuteToggle").classList.toggle("active", video.muted);
  });
  const chevronDown = `<svg class="cut-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const chevronUp = `<svg class="cut-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  $("cutCoachToggle")?.addEventListener("click", () => {
    const coach = $("cutCoach");
    if (!coach) return;
    const collapsed = coach.classList.toggle("collapsed");
    $("cutCoachToggle").innerHTML = collapsed ? chevronDown : chevronUp;
    $("cutCoachToggle").setAttribute("aria-expanded", String(!collapsed));
  });
  $("cutAnalyse")?.addEventListener("click", () => {
    const coach = $("cutCoach");
    if (coach?.classList.contains("collapsed")) {
      coach.classList.remove("collapsed");
      if ($("cutCoachToggle")) {
        $("cutCoachToggle").innerHTML = chevronUp;
        $("cutCoachToggle").setAttribute("aria-expanded", "true");
      }
    }
  });
  $("cutSnapToggle")?.addEventListener("click", () => {
    snapEnabled = !snapEnabled;
    $("cutSnapToggle").classList.toggle("active", snapEnabled);
    $("cutSnapToggle").setAttribute("aria-pressed", String(snapEnabled));
  });
  // Bottom-toolbar Resize control: canvas ratio/custom size apply
  // immediately (layout-only state); Fit/Fill/Original act on the
  // selected clip (or the clip under the playhead).
  const resizePop = $("cutResizePop");
  function closeResizePop() {
    resizePop?.classList.add("hidden");
    $("cutResizeToggle")?.setAttribute("aria-expanded", "false");
  }
  function setCanvasSize(w, h) {
    const width = clamp(Math.round(Number(w) / 2) * 2, 320, 3840, 1280);
    const height = clamp(Math.round(Number(h) / 2) * 2, 180, 2160, 720);
    commit(() => {
      state.project.width = width;
      state.project.height = height;
      state.project.ratio = Object.entries(RATIOS).find(([, dims]) => dims[0] === width && dims[1] === height)?.[0] || "CUSTOM";
    });
  }
  function resizeTargetClip() {
    const item = selectedItem();
    if (item && item.kind !== "audio" && state.selected?.kind !== "text" && state.selected?.kind !== "look") return item;
    return visualAt(state.playhead);
  }
  $("cutResizeToggle")?.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!resizePop) return;
    const opening = resizePop.classList.contains("hidden");
    if (!opening) { closeResizePop(); return; }
    resizePop.classList.remove("hidden");
    $("cutResizeToggle").setAttribute("aria-expanded", "true");
    const rect = event.currentTarget.getBoundingClientRect();
    resizePop.style.left = `${Math.max(8, Math.min(window.innerWidth - (resizePop.offsetWidth || 260) - 8, rect.left))}px`;
    resizePop.style.top = `${Math.max(8, rect.top - (resizePop.offsetHeight || 280) - 10)}px`;
    $("cutResizeW").value = String(state.project.width);
    $("cutResizeH").value = String(state.project.height);
    document.querySelectorAll("[data-resize-ratio]").forEach((b) => b.classList.toggle("active", b.dataset.resizeRatio === state.project.ratio));
  });
  resizePop?.addEventListener("click", (event) => {
    const ratioBtn = event.target.closest("[data-resize-ratio]");
    if (ratioBtn) { setRatio(ratioBtn.dataset.resizeRatio); closeResizePop(); return; }
    const fitBtn = event.target.closest("[data-resize-fit]");
    if (fitBtn) {
      const clip = resizeTargetClip();
      if (!clip) { $("cutResizeNote").textContent = "Select a video or image clip first."; return; }
      commit(() => { clip.fit = fitBtn.dataset.resizeFit; });
      closeResizePop();
      return;
    }
    if (event.target.closest("[data-resize-matchsize]")) {
      const clip = resizeTargetClip();
      if (!clip) { $("cutResizeNote").textContent = "Select a video or image clip first."; return; }
      if (Number(clip.width) > 0 && Number(clip.height) > 0) { setCanvasSize(clip.width, clip.height); closeResizePop(); }
      else $("cutResizeNote").textContent = "This clip has no known original size.";
    }
  });
  $("cutResizeApply")?.addEventListener("click", () => {
    setCanvasSize($("cutResizeW").value, $("cutResizeH").value);
    closeResizePop();
  });
  document.addEventListener("click", (event) => {
    if (resizePop && !resizePop.classList.contains("hidden") && !event.target.closest("#cutResizePop") && !event.target.closest("#cutResizeToggle")) closeResizePop();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && resizePop && !resizePop.classList.contains("hidden")) closeResizePop();
  });
  $("cutZoom")?.addEventListener("input", (event) => setTimelineZoom(Number(event.target.value)));
  $("cutZoomOut")?.addEventListener("click", () => setTimelineZoom(PX_PER_SECOND - 8));
  $("cutZoomIn")?.addEventListener("click", () => setTimelineZoom(PX_PER_SECOND + 8));
  $("cutZoomFit")?.addEventListener("click", () => {
    const scroller = $("cutTimelineInner")?.parentElement;
    const dur = Math.max(4, projectDuration());
    const avail = Math.max(240, (scroller?.clientWidth || 600) - 90);
    setTimelineZoom(avail / dur);
  });
  $("cutTimelineInner")?.parentElement?.addEventListener("wheel", (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    setTimelineZoom(PX_PER_SECOND + (event.deltaY < 0 ? 6 : -6));
  }, { passive: false });

  let canvasDrag = null;
  $("cutTransformBox")?.addEventListener("pointerdown", (event) => {
    const item = selectedItem();
    const video = $("cutPreview");
    if (!item || !video || !video.clientWidth || !video.clientHeight) return;
    event.preventDefault();
    event.stopPropagation();
    const handle = event.target.closest("[data-canvas-handle]")?.dataset.canvasHandle || "";
    const before = snapshot();
    const startX = event.clientX;
    const startY = event.clientY;
    const boxEl = $("cutTransformBox");
    const originBoxW = boxEl?.clientWidth || video.clientWidth;
    const originBoxH = boxEl?.clientHeight || video.clientHeight;
    if (state.selected.kind === "text") {
      canvasDrag = {
        kind: "text",
        handle,
        before,
        startX,
        startY,
        originX: clamp(item.x ?? 0.5, 0.05, 0.95, 0.5),
        originY: clamp(item.y ?? 0.5, 0.05, 0.95, 0.5),
        originSize: clamp(item.size, 12, 160, 42),
        originBoxW,
        originBoxH,
      };
    } else {
      const settings = normalizeEffectSettings(item);
      canvasDrag = {
        kind: "clip",
        handle,
        before,
        startX,
        startY,
        originX: clamp(settings.x, -0.5, 0.5, 0),
        originY: clamp(settings.y, -0.5, 0.5, 0),
        originScale: clamp(settings.scale, 0.25, 3, 1),
        originBoxW,
        originBoxH,
      };
    }
    try { $("cutTransformBox").setPointerCapture(event.pointerId); } catch { /* capture unavailable */ }
  });
  $("cutTransformBox")?.addEventListener("pointermove", (event) => {
    if (!canvasDrag) return;
    const item = selectedItem();
    const video = $("cutPreview");
    if (!item || !video || !video.clientWidth || !video.clientHeight) return;
    const dx = (event.clientX - canvasDrag.startX) / video.clientWidth;
    const dy = (event.clientY - canvasDrag.startY) / video.clientHeight;
    if (canvasDrag.handle) {
      // Anchored resize: side handles move one axis only, the bottom
      // handle moves the vertical axis, corners move both. The edge
      // opposite the dragged handle stays fixed.
      const h = canvasDrag.handle;
      const east = h.includes("e");
      const west = h.includes("w");
      const north = h.includes("n");
      const south = h.includes("s");
      const vw = video.clientWidth;
      const vh = video.clientHeight;
      const dxPx = event.clientX - canvasDrag.startX;
      const dyPx = event.clientY - canvasDrag.startY;
      const bw0 = canvasDrag.originBoxW || vw * canvasDrag.originScale;
      const bh0 = canvasDrag.originBoxH || vh * canvasDrag.originScale;
      if (canvasDrag.kind === "text") {
        const parts = [];
        if (east) parts.push(dx);
        if (west) parts.push(-dx);
        if (south) parts.push(dy);
        if (north) parts.push(-dy);
        const delta = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
        item.size = Math.round(clamp(canvasDrag.originSize * (1 + delta * 1.4), 12, 160, 42));
      } else {
        const candidates = [];
        if (east) candidates.push((bw0 + dxPx) / vw);
        if (west) candidates.push((bw0 - dxPx) / vw);
        if (south) candidates.push((bh0 + dyPx) / vh);
        if (north) candidates.push((bh0 - dyPx) / vh);
        const scale = candidates.length
          ? clamp(candidates.reduce((a, b) => a + b, 0) / candidates.length, 0.25, 3, canvasDrag.originScale)
          : canvasDrag.originScale;
        const cx0 = (0.5 + canvasDrag.originX) * vw;
        const cy0 = (0.5 + canvasDrag.originY) * vh;
        let nextX = canvasDrag.originX;
        let nextY = canvasDrag.originY;
        if (east) nextX = (cx0 - bw0 / 2 + (scale * vw) / 2) / vw - 0.5;
        if (west) nextX = (cx0 + bw0 / 2 - (scale * vw) / 2) / vw - 0.5;
        if (south) nextY = (cy0 - bh0 / 2 + (scale * vh) / 2) / vh - 0.5;
        if (north) nextY = (cy0 + bh0 / 2 - (scale * vh) / 2) / vh - 0.5;
        item.effectSettings = normalizeEffectSettings({
          ...item,
          effectSettings: {
            ...normalizeEffectSettings(item),
            scale: Number(scale.toFixed(3)),
            x: Number(clamp(nextX, -0.5, 0.5, 0).toFixed(3)),
            y: Number(clamp(nextY, -0.5, 0.5, 0).toFixed(3)),
          },
        });
      }
    } else if (canvasDrag.kind === "text") {
      item.x = Number(clamp(canvasDrag.originX + dx, 0.05, 0.95, 0.5).toFixed(3));
      item.y = Number(clamp(canvasDrag.originY + dy, 0.05, 0.95, 0.5).toFixed(3));
      item.position = item.y < 0.34 ? "top" : item.y > 0.66 ? "bottom" : "middle";
    } else {
      item.effectSettings = normalizeEffectSettings({
        ...item,
        effectSettings: {
          ...normalizeEffectSettings(item),
          x: Number(clamp(canvasDrag.originX + dx, -0.5, 0.5, 0).toFixed(3)),
          y: Number(clamp(canvasDrag.originY + dy, -0.5, 0.5, 0).toFixed(3)),
        },
      });
    }
    renderCanvasOverlay();
    applyLivePreviewStyle();
    renderInspector();
  });
  const finishCanvasDrag = () => {
    if (!canvasDrag) return;
    const kind = canvasDrag.kind;
    const before = canvasDrag.before;
    canvasDrag = null;
    pushHistory(before);
    persist();
    applyLivePreviewStyle();
    if (kind === "text" || !$("cutPreview")?.src) schedulePreview();
  };
  $("cutTransformBox")?.addEventListener("pointerup", finishCanvasDrag);
  $("cutTransformBox")?.addEventListener("pointercancel", finishCanvasDrag);
  window.addEventListener("resize", renderCanvasOverlay);

  $("cutRatioBtn")?.addEventListener("click", (event) => {
    event.stopPropagation();
    const menu = $("cutRatioMenu");
    if (!menu) return;
    renderRatioMenu();
    const open = menu.classList.toggle("hidden") === false;
    $("cutRatioBtn").setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest("#cutRatioPicker")) {
      $("cutRatioMenu")?.classList.add("hidden");
      $("cutRatioBtn")?.setAttribute("aria-expanded", "false");
    }
  });

  function copySelected() {
    if (getMulti().length) {
      const items = [];
      for (const m of getMulti()) {
        if (m.kind === "look-seg") {
          const clip = findItem(m.id, "clip");
          const inst = clip && clip.kind !== "audio" ? normalizeEffectStack(clip).find((e) => e.uid === m.effectUid) : null;
          if (inst) items.push({ kind: "look-seg", clipId: clip.id, inst: clone(inst) });
        } else if (m.kind === "transition") {
          const clip = findItem(m.id, "clip");
          if (clip && clip.kind !== "audio") {
            const list = normalizeTransitionInstances(clip);
            const inst = (m.transitionUid && list.find((t) => t.uid === m.transitionUid)) || list.find((t) => t.enabled !== false) || list[0];
            if (inst) items.push({ kind: "transition", clipId: clip.id, inst: clone(inst) });
          }
        } else {
          const obj = findItem(m.id, m.kind);
          if (obj) items.push({ kind: m.kind, data: clone(obj) });
        }
      }
      if (items.length) {
        cutClipboard = { kind: "multi", items };
        $("cutTimelineStatus").textContent = `${items.length} ITEMS COPIED`;
      }
      return;
    }
    const item = selectedItem();
    if (!item) return;
    cutClipboard = { kind: state.selected.kind, data: clone(item) };
    $("cutTimelineStatus").textContent = "COPIED TO CLIPBOARD";
  }

  function pasteClipboard() {
    if (cutClipboard?.kind === "multi" && Array.isArray(cutClipboard.items)) {
      const items = cutClipboard.items;
      commit(() => {
        const phClip = visualAt(state.playhead);
        let insertAt = phClip ? state.project.clips.indexOf(phClip) + 1 : state.project.clips.length;
        let firstPasted = null;
        const pastedClipIds = new Set();
        let textBase = null;
        let lookBase = null;
        let audioBase = null;
        for (const it of items) {
          if (it.kind === "text" && textBase === null) textBase = num(it.data.start);
          if (it.kind === "look" && lookBase === null) lookBase = num(it.data.start);
          if (it.kind === "clip" && it.data.kind === "audio" && audioBase === null) audioBase = num(it.data.start);
        }
        // Visual clips ripple-insert after the playhead clip, in order.
        for (const it of items) {
          if (it.kind === "clip" && it.data.kind !== "audio") {
            const copy = clone(it.data);
            copy.id = uid("clip");
            reuidClipInstances(copy);
            state.project.clips.splice(insertAt, 0, copy);
            insertAt += 1;
            pastedClipIds.add(copy.id);
            if (!firstPasted) firstPasted = { kind: "clip", id: copy.id };
          }
        }
        for (const it of items) {
          if (it.kind === "clip" && it.data.kind === "audio") {
            const copy = clone(it.data);
            copy.id = uid("clip");
            copy.start = Number((state.playhead + (num(it.data.start) - (audioBase ?? num(it.data.start)))).toFixed(2));
            state.project.clips.push(copy);
            pastedClipIds.add(copy.id);
          } else if (it.kind === "text") {
            const copy = clone(it.data);
            copy.id = uid("text");
            copy.start = Number((state.playhead + (num(it.data.start) - (textBase ?? num(it.data.start)))).toFixed(2));
            state.project.texts.push(copy);
            if (!firstPasted) firstPasted = { kind: "text", id: copy.id };
          } else if (it.kind === "look") {
            const copy = clone(it.data);
            copy.id = uid("look");
            copy.start = Number((state.playhead + (num(it.data.start) - (lookBase ?? num(it.data.start)))).toFixed(2));
            state.project.detachedLooks.push(copy);
          }
        }
        const fallbackTransitionClip = () => {
          const v = visualClips();
          const ph = visualAt(state.playhead);
          if (ph && v.indexOf(ph) < v.length - 1) return ph;
          return v.find((c) => pastedClipIds.has(c.id) && v.indexOf(c) < v.length - 1) || ph || v[0] || null;
        };
        // Effect/transition instances stack onto their original clip when
        // it still exists, otherwise onto the playhead clip.
        for (const it of items) {
          if (it.kind === "look-seg") {
            const target = findItem(it.clipId, "clip") || visualAt(state.playhead);
            if (!target || target.kind === "audio") continue;
            const inst = clone(it.inst);
            inst.uid = uid("fx");
            const dur = clipDuration(target);
            inst.duration = clamp(inst.duration, 0.1, Math.max(0.1, dur), 0.5);
            inst.start = clamp(inst.start, 0, Math.max(0, dur - inst.duration), 0);
            const stack = normalizeEffectStack(target);
            inst.order = stack.length;
            stack.push(inst);
            target.effects = stack;
            syncEffectMirror(target);
          } else if (it.kind === "transition") {
            let target = findItem(it.clipId, "clip");
            const vNow = visualClips();
            if (!target || target.kind === "audio" || vNow.indexOf(target) === vNow.length - 1) target = fallbackTransitionClip();
            if (!target || target.kind === "audio") continue;
            const list = normalizeTransitionInstances(target);
            const inst = clone(it.inst);
            inst.uid = uid("tr");
            inst.order = list.length;
            list.push(inst);
            target.transitions = list;
            syncTransitionMirror(target);
          }
        }
        if (firstPasted) state.selected = firstPasted;
      });
      $("cutTimelineStatus").textContent = `${items.length} ITEMS PASTED`;
      return;
    }
    if (!cutClipboard?.data) return;
    const copy = clone(cutClipboard.data);
    copy.id = uid(cutClipboard.kind === "text" ? "text" : cutClipboard.kind === "look" ? "look" : "clip");
    if (cutClipboard.kind !== "look") reuidClipInstances(copy);
    if (cutClipboard.kind === "text" || cutClipboard.kind === "look" || copy.kind === "audio") copy.start = Number(state.playhead.toFixed(2));
    commit(() => {
      if (cutClipboard.kind === "text") state.project.texts.push(copy);
      else if (cutClipboard.kind === "look") state.project.detachedLooks.push(copy);
      else state.project.clips.push(copy);
    });
    select(cutClipboard.kind, copy.id);
  }

  // Instance clipboards for the segment/transition context menus: copying
  // an effect instance copies only that instance (uid, timing, amount,
  // parameters) — never the whole clip and never any other instance.
  let fxClipboard = null;
  let trClipboard = null;
  let pendingPreset = null;

  function copyEffectInstance() {
    const clip = selectedItem();
    if (!clip || clip.kind === "audio" || state.selected?.kind !== "look-seg") return;
    const inst = selectedEffectInstance(clip);
    if (!inst) return;
    fxClipboard = clone(inst);
    $("cutTimelineStatus").textContent = "EFFECT INSTANCE COPIED";
  }
  function duplicateEffectInstance() {
    const clip = selectedItem();
    if (!clip || clip.kind === "audio" || state.selected?.kind !== "look-seg") return;
    const inst = selectedEffectInstance(clip);
    if (!inst) return;
    commit(() => {
      const stack = normalizeEffectStack(clip);
      const idx = Math.max(0, stack.findIndex((e) => e.uid === inst.uid));
      const copy = clone(stack[idx]);
      copy.uid = uid("fx");
      stack.splice(idx + 1, 0, copy);
      stack.forEach((e, i) => { e.order = i; });
      clip.effects = stack;
      syncEffectMirror(clip);
      state.selected = { kind: "look-seg", id: clip.id, effectUid: copy.uid };
    });
  }
  function pasteEffectInstance() {
    const clip = selectedItem();
    if (!clip || clip.kind === "audio" || !fxClipboard) return;
    commit(() => {
      const inst = clone(fxClipboard);
      inst.uid = uid("fx");
      const dur = clipDuration(clip);
      inst.duration = clamp(inst.duration, 0.1, Math.max(0.1, dur), 0.5);
      inst.start = clamp(inst.start, 0, Math.max(0, dur - inst.duration), 0);
      const stack = normalizeEffectStack(clip);
      stack.push(inst);
      stack.forEach((e, i) => { e.order = i; });
      clip.effects = stack;
      syncEffectMirror(clip);
      state.selected = { kind: "look-seg", id: clip.id, effectUid: inst.uid };
    });
  }
  function copyTransitionInstance() {
    const clip = selectedItem();
    if (!clip || clip.kind === "audio") return;
    const list = normalizeTransitionInstances(clip);
    const inst = (state.selected?.transitionUid && list.find((t) => t.uid === state.selected.transitionUid)) || list.find((t) => t.enabled !== false) || list[0];
    if (!inst) return;
    trClipboard = clone(inst);
    $("cutTimelineStatus").textContent = "TRANSITION COPIED";
  }
  function duplicateTransitionInstance() {
    const clip = selectedItem();
    if (!clip || clip.kind === "audio") return;
    const list = normalizeTransitionInstances(clip);
    const inst = (state.selected?.transitionUid && list.find((t) => t.uid === state.selected.transitionUid)) || list.find((t) => t.enabled !== false) || list[0];
    if (!inst) return;
    commit(() => {
      const copy = clone(inst);
      copy.uid = uid("tr");
      list.push(copy);
      list.forEach((t, i) => { t.order = i; });
      clip.transitions = list;
      syncTransitionMirror(clip);
      state.selected = { kind: "transition", id: clip.id, transitionUid: copy.uid };
    });
  }
  function pasteTransitionInstance() {
    const clip = selectedItem();
    if (!clip || clip.kind === "audio" || !trClipboard) return;
    commit(() => {
      const list = normalizeTransitionInstances(clip);
      const inst = clone(trClipboard);
      inst.uid = uid("tr");
      inst.duration = clamp(inst.duration, 0.05, 1.5, 0.45);
      inst.start = clamp(inst.start, -inst.duration, -0.05, -inst.duration);
      list.push(inst);
      list.forEach((t, i) => { t.order = i; });
      clip.transitions = list;
      syncTransitionMirror(clip);
      state.selected = { kind: "transition", id: clip.id, transitionUid: inst.uid };
    });
  }

  $("cutMediaSearch")?.addEventListener("input", renderMedia);
  $("cutMediaSort")?.addEventListener("change", renderMedia);
  $("cutGuidesToggle")?.addEventListener("click", () => {
    const overlay = $("cutGuidesOverlay");
    if (!overlay) return;
    const on = overlay.classList.toggle("hidden") === false;
    $("cutGuidesToggle").classList.toggle("active", on);
    $("cutGuidesToggle").setAttribute("aria-pressed", String(on));
  });

  function closeContextMenu() {
    $("cutContextMenu")?.classList.add("hidden");
  }
  $("cutTimelineInner")?.addEventListener("contextmenu", (event) => {
    const clipEl = event.target.closest("[data-look-id], [data-look-clip-id], [data-transition-clip-id], [data-clip-id], [data-text-id], [data-audio-id]");
    if (!clipEl) return;
    event.preventDefault();
    const isDetachedLook = Boolean(clipEl.dataset.lookId && !clipEl.dataset.lookClipId);
    const kind = isDetachedLook
      ? "look"
      : clipEl.dataset.lookClipId || clipEl.classList.contains("cut-look-segment")
        ? "look-seg"
        : clipEl.dataset.transitionClipId
          ? "transition"
          : (clipEl.dataset.textId ? "text" : "clip");
    const id = isDetachedLook ? clipEl.dataset.lookId : clipEl.dataset.lookClipId || clipEl.dataset.transitionClipId || clipEl.dataset.textId || clipEl.dataset.clipId || clipEl.dataset.audioId;
    // Right-click selects the exact object under the pointer (instance uid
    // included) so menu actions — especially Delete — hit what was clicked.
    if (kind === "look-seg") state.selected = { kind, id, effectUid: clipEl.dataset.effectUid || "" };
    else state.selected = { kind, id };
    renderAll();
    const item = selectedItem();
    const menu = $("cutContextMenu");
    if (!menu || !item) return;
    const isText = kind === "text";
    const isSeg = kind === "look-seg" || kind === "transition";
    const isVisual = !isText && !isSeg && kind !== "look" && item.kind !== "audio";
    const playheadClip = visualAt(state.playhead);
    const canAttach = kind === "look" && playheadClip && playheadClip.kind !== "audio";
    menu.innerHTML = kind === "look-seg" ? `
      <button class="cut-context-item" type="button" data-ctx="selectclip"><span>Select Clip</span></button>
      <button class="cut-context-item" type="button" data-ctx="fxcopy"><span>Copy Effect Instance</span><kbd>Ctrl+C</kbd></button>
      <button class="cut-context-item" type="button" data-ctx="fxdup"><span>Duplicate Effect Instance</span></button>
      <button class="cut-context-item" type="button" data-ctx="fxpaste" ${fxClipboard ? "" : "disabled"}><span>Paste Effect Instance</span><kbd>Ctrl+V</kbd></button>
      <button class="cut-context-item danger" type="button" data-ctx="delete"><span>Delete Effect Instance</span><kbd>Del</kbd></button>
    ` : kind === "transition" ? `
      <button class="cut-context-item" type="button" data-ctx="selectclip"><span>Select Clip</span></button>
      <button class="cut-context-item" type="button" data-ctx="trcopy"><span>Copy Transition</span><kbd>Ctrl+C</kbd></button>
      <button class="cut-context-item" type="button" data-ctx="trdup"><span>Duplicate Transition</span></button>
      <button class="cut-context-item" type="button" data-ctx="trpaste" ${trClipboard ? "" : "disabled"}><span>Paste Transition</span><kbd>Ctrl+V</kbd></button>
      <button class="cut-context-item danger" type="button" data-ctx="delete"><span>Delete Transition</span><kbd>Del</kbd></button>
    ` : kind === "look" ? `
      <button class="cut-context-item" type="button" data-ctx="attach" ${canAttach ? "" : "disabled"}><span>Attach to Clip at Playhead</span></button>
      <button class="cut-context-item" type="button" data-ctx="copy"><span>Copy</span><kbd>Ctrl+C</kbd></button>
      <button class="cut-context-item" type="button" data-ctx="paste" ${cutClipboard ? "" : "disabled"}><span>Paste</span><kbd>Ctrl+V</kbd></button>
      <button class="cut-context-item" type="button" data-ctx="duplicate"><span>Duplicate</span><kbd>Ctrl+D</kbd></button>
      <button class="cut-context-item danger" type="button" data-ctx="delete"><span>Delete Look</span><kbd>Del</kbd></button>
    ` : `
      <button class="cut-context-item" type="button" data-ctx="cut"><span>Cut</span><kbd>Ctrl+X</kbd></button>
      <button class="cut-context-item" type="button" data-ctx="split"><span>Split at Playhead</span><kbd>Ctrl+B</kbd></button>
      <button class="cut-context-item" type="button" data-ctx="copy"><span>Copy</span><kbd>Ctrl+C</kbd></button>
      <button class="cut-context-item" type="button" data-ctx="paste" ${cutClipboard ? "" : "disabled"}><span>Paste</span><kbd>Ctrl+V</kbd></button>
      <button class="cut-context-item" type="button" data-ctx="duplicate"><span>Duplicate</span><kbd>Ctrl+D</kbd></button>
      ${isVisual || isText ? '<button class="cut-context-item" type="button" data-ctx="center"><span>Center in Canvas</span></button>' : ""}
      ${isVisual || isText ? '<button class="cut-context-item" type="button" data-ctx="reset"><span>Reset Transform</span></button>' : ""}
      ${isText ? '<button class="cut-context-item" type="button" data-ctx="nobg"><span>Remove Text Background</span></button>' : ""}
      <button class="cut-context-item danger" type="button" data-ctx="delete"><span>Delete</span><kbd>Del</kbd></button>
    `;
    menu.style.left = `${Math.min(window.innerWidth - 190, event.clientX)}px`;
    menu.style.top = `${Math.min(window.innerHeight - 260, event.clientY)}px`;
    menu.classList.remove("hidden");
  });
  $("cutContextMenu")?.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-ctx]");
    if (!btn || btn.disabled) return;
    const action = btn.dataset.ctx;
    closeContextMenu();
    if (action === "selectclip") { const clip = selectedItem(); if (clip) select("clip", clip.id); }
    else if (action === "attach") { const clip = visualAt(state.playhead); const look = selectedItem(); if (clip && look && clip.kind !== "audio") attachLook(look.id, clip.id); }
    else if (action === "split") splitSelected();
    else if (action === "copy") copySelected();
    else if (action === "paste") pasteClipboard();
    else if (action === "duplicate") duplicateSelected();
    else if (action === "delete") deleteSelected();
    else if (action === "cut") { copySelected(); deleteSelected(); }
    else if (action === "fxcopy") copyEffectInstance();
    else if (action === "fxdup") duplicateEffectInstance();
    else if (action === "fxpaste") pasteEffectInstance();
    else if (action === "trcopy") copyTransitionInstance();
    else if (action === "trdup") duplicateTransitionInstance();
    else if (action === "trpaste") pasteTransitionInstance();
    else if (action === "preset-apply") {
      if (!pendingPreset) return;
      if (pendingPreset.kind === "transition") applyTransition(pendingPreset.id);
      else applyEffect(pendingPreset.id, null, pendingPreset.kind);
    } else if (action === "preset-applyph") {
      if (!pendingPreset) return;
      if (pendingPreset.kind === "transition") applyTransition(pendingPreset.id);
      else {
        const clip = visualAt(state.playhead);
        if (clip && clip.kind !== "audio") {
          const local = Math.max(0, state.playhead - visualStart(visualClips().indexOf(clip)));
          applyEffect(pendingPreset.id, clip.id, pendingPreset.kind, local);
        }
      }
    } else if (action === "preset-test") {
      if (!pendingPreset) return;
      if (pendingPreset.kind === "transition") {
        testTransitionPreview(pendingPreset.id);
        const label = TRANSITIONS.find((t) => t.id === pendingPreset.id)?.label || pendingPreset.id;
        $("cutTimelineStatus").textContent = `TESTING TRANSITION: ${label.toUpperCase()} · LEFT-CLICK TO APPLY`;
      } else {
        previewTestEffect = previewTestEffect === pendingPreset.id ? "" : pendingPreset.id;
        applyLivePreviewStyle();
        const label = EFFECTS.find((e) => e.id === pendingPreset.id)?.label || pendingPreset.id;
        $("cutTimelineStatus").textContent = previewTestEffect
          ? `TESTING: ${label.toUpperCase()} · LEFT-CLICK TO ADD · ESC TO CLEAR`
          : `${state.project.clips.length} MEDIA · ${state.project.texts.length} TEXT`;
      }
    }
    else if (action === "nobg") {
      const item = selectedItem();
      if (item && state.selected?.kind === "text") commit(() => { item.backgroundAlpha = 0; });
    } else if (action === "center") {
      const item = selectedItem();
      if (!item) return;
      commit(() => {
        if (state.selected?.kind === "text") { item.x = 0.5; item.y = 0.5; item.position = "middle"; }
        else { item.effectSettings = normalizeEffectSettings({ ...item, effectSettings: { ...normalizeEffectSettings(item), x: 0, y: 0 } }); }
      });
    } else if (action === "reset") {
      const item = selectedItem();
      if (!item) return;
      commit(() => {
        if (state.selected?.kind === "text") { item.x = 0.5; item.y = 0.5; item.position = "middle"; item.size = 44; }
        else { item.effectSettings = normalizeEffectSettings({ ...item, effectSettings: { ...normalizeEffectSettings(item), x: 0, y: 0, scale: 1, rotation: 0 } }); }
      });
    }
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest("#cutContextMenu")) closeContextMenu();
  });

  // CapCut Desktop previews a transition on hover before applying it;
  // effects/filters preview live on the player while hovered as well.
  function testTransitionPreview(transId) {
    const video = $("cutPreview");
    if (!video || !transId) return;
    const cls = /zoom|radial|distance|squeeze|swirl|pinwheel/.test(transId) ? "test-trans-zoom"
      : /slide|cover|reveal|swap|directional/.test(transId) ? "test-trans-slide"
      : /wipe|smooth|slice|wind|blinds|pan/.test(transId) ? "test-trans-wipe"
      : /blur|hblur/.test(transId) ? "test-trans-blur"
      : "test-trans-fade";
    video.classList.remove("test-trans-fade", "test-trans-zoom", "test-trans-slide", "test-trans-wipe", "test-trans-blur");
    void video.offsetWidth;
    video.classList.add(cls);
    setTimeout(() => video.classList.remove(cls), 700);
  }

  document.querySelector(".cut-library")?.addEventListener("contextmenu", (event) => {
    const card = event.target.closest("[data-effect], [data-filter], [data-transition]");
    if (!card) return;
    event.preventDefault();
    const effectId = card.dataset.effect || card.dataset.filter || "";
    const transId = card.dataset.transition || "";
    pendingPreset = effectId
      ? { kind: card.dataset.effect ? "effect" : "filter", id: effectId }
      : { kind: "transition", id: transId };
    const menu = $("cutContextMenu");
    if (!menu) return;
    const label = effectId
      ? (EFFECTS.find((e) => e.id === effectId)?.label || effectId)
      : (TRANSITIONS.find((t) => t.id === transId)?.label || transId);
    menu.innerHTML = `
      <button class="cut-context-item" type="button" data-ctx="preset-apply"><span>${transId ? "Apply Transition" : "Apply to Selected Clip"}</span></button>
      <button class="cut-context-item" type="button" data-ctx="preset-applyph"><span>${transId ? "Apply at Playhead Join" : "Apply at Playhead"}</span></button>
      <button class="cut-context-item" type="button" data-ctx="preset-test"><span>${transId ? "Preview Transition" : previewTestEffect === effectId ? "Clear Test Preview" : "Test Preview"}: ${esc(label)}</span></button>
    `;
    menu.style.left = `${Math.min(window.innerWidth - 250, event.clientX)}px`;
    menu.style.top = `${Math.min(window.innerHeight - 170, event.clientY)}px`;
    menu.classList.remove("hidden");
  });
  // Hover previews (CapCut-verified): effect/filter hover tests the look on
  // the player and clears on leave; transition hover plays the test anim.
  let hoverTestId = "";
  let hoverTransId = "";
  let presetDragging = false;
  const libraryEl = document.querySelector(".cut-library");
  libraryEl?.addEventListener("dragstart", () => { presetDragging = true; });
  libraryEl?.addEventListener("dragend", () => { presetDragging = false; });
  libraryEl?.addEventListener("mouseover", (event) => {
    if (presetDragging) return;
    const fxCard = event.target.closest("[data-effect], [data-filter]");
    const fxId = fxCard ? (fxCard.dataset.effect || fxCard.dataset.filter || "") : "";
    if (fxId !== hoverTestId) {
      hoverTestId = fxId;
      if (fxId && EFFECT_IDS.has(fxId)) { previewTestEffect = fxId; applyLivePreviewStyle(); }
    }
    const trCard = event.target.closest("[data-transition]");
    const trId = trCard ? (trCard.dataset.transition || "") : "";
    if (trId && trId !== hoverTransId) { hoverTransId = trId; testTransitionPreview(trId); }
    if (!trId) hoverTransId = "";
  });
  libraryEl?.addEventListener("mouseleave", () => {
    if (hoverTestId && previewTestEffect === hoverTestId) { previewTestEffect = ""; applyLivePreviewStyle(); }
    hoverTestId = "";
    hoverTransId = "";
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && previewTestEffect) {
      previewTestEffect = "";
      applyLivePreviewStyle();
      $("cutTimelineStatus").textContent = `${state.project.clips.length} MEDIA · ${state.project.texts.length} TEXT`;
    }
  });

  let moveDrag = null;
  const finishMoveDrag = (event, cancelled = false) => {
    if (!moveDrag || (event && Number.isFinite(event.pointerId) && event.pointerId !== moveDrag.pointerId)) return;
    const active = moveDrag;
    moveDrag = null;
    document.body.classList.remove("cut-scrubbing");
    try { $("cutTimelineInner").releasePointerCapture(active.pointerId); } catch { /* released */ }
    if (cancelled && active.before) {
      state.project = clone(active.before);
      persist();
      renderAll();
    } else if (active.moved) {
      pushHistory(active.before);
      persist();
      renderAll();
      schedulePreview();
    }
  };
  $("cutTimelineInner").addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.target.closest("[data-clip-handle], [data-effect-handle], [data-look-handle], [data-transition-handle]")) return;
    const lookSeg = event.target.closest(".cut-look-segment");
    const transMarker = event.target.closest(".cut-transition-marker");
    const clipEl = event.target.closest(".cut-clip");
    if (!lookSeg && !transMarker && !clipEl) return;
    event.preventDefault();
    const before = snapshot();
    if (lookSeg) {
      const lookId = lookSeg.dataset.lookId || "";
      const clipId = lookSeg.dataset.clipId || "";
      const item = lookId ? findItem(lookId, "look") : findItem(clipId, "clip");
      if (!item) return;
      const effectUid = lookSeg.dataset.effectUid || "";
      const inst = !lookId && effectUid ? normalizeEffectStack(item).find((e) => e.uid === effectUid) : null;
      const originStart = lookId ? num(item.start) : inst ? inst.start : normalizeEffectSettings(item).start;
      moveDrag = { type: lookId ? "detached-look" : inst ? "effect" : "look", id: item.id, effectUid, pointerId: event.pointerId, startX: event.clientX, originStart, before, moved: false };
      // Select synchronously on pointerdown. Selection used to rely on the
      // trailing click event, which preventDefault + timeline re-renders
      // during drags intermittently swallowed — segments felt unselectable
      // and Delete then hit the wrong (or no) object.
      if (lookId) state.selected = { kind: "look", id: item.id };
      else {
        const prim = inst || primaryEffectInstance(item);
        state.selected = { kind: "look-seg", id: item.id, effectUid: prim ? prim.uid : effectUid };
      }
    } else if (transMarker) {
      const clipId = transMarker.dataset.clipId || "";
      const item = findItem(clipId, "clip");
      if (!item) return;
      moveDrag = { type: "transition", id: item.id, pointerId: event.pointerId, startX: event.clientX, originStart: num(item.transition?.start, -0.45), before, moved: false };
      state.selected = { kind: "transition", id: item.id };
    } else if (clipEl) {
      const kind = clipEl.dataset.textId ? "text" : "clip";
      const id = clipEl.dataset.textId || clipEl.dataset.clipId || clipEl.dataset.audioId || "";
      const item = findItem(id, kind);
      if (!item) return;
      const type = kind === "text" ? "text" : item.kind === "audio" ? "audio" : "video";
      moveDrag = (kind === "clip" && isTrackLocked(item)) ? null : { type, id: item.id, kind, pointerId: event.pointerId, startX: event.clientX, originStart: num(item.start), before, moved: false };
      state.selected = { kind, id: item.id };
    }
    renderTimeline();
    renderInspector();
    document.body.classList.add("cut-scrubbing");
    try { $("cutTimelineInner").setPointerCapture(event.pointerId); } catch { /* capture unavailable */ }
  });
  $("cutTimelineInner").addEventListener("pointermove", (event) => {
    if (!moveDrag || event.pointerId !== moveDrag.pointerId) return;
    const dxPx = event.clientX - moveDrag.startX;
    if (!moveDrag.moved && Math.abs(dxPx) < 4) return;
    moveDrag.moved = true;
    const deltaSec = dxPx / PX_PER_SECOND;
    if (moveDrag.type === "detached-look") {
      const item = findItem(moveDrag.id, "look");
      if (!item) return;
      item.start = Number(Math.max(0, moveDrag.originStart + deltaSec).toFixed(2));
    } else if (moveDrag.type === "effect") {
      const item = findItem(moveDrag.id, "clip");
      if (!item) return;
      const inst = normalizeEffectStack(item).find((e) => e.uid === moveDrag.effectUid) || primaryEffectInstance(item);
      if (!inst) return;
      const maxStart = Math.max(0, clipDuration(item) - inst.duration);
      inst.start = Number(clamp(moveDrag.originStart + deltaSec, 0, maxStart, 0).toFixed(2));
      syncEffectMirror(item);
    } else if (moveDrag.type === "look") {
      const item = findItem(moveDrag.id, "clip");
      if (!item) return;
      const s = normalizeEffectSettings(item);
      const maxStart = Math.max(0, clipDuration(item) - s.duration);
      item.effectSettings = { ...s, start: Number(clamp(moveDrag.originStart + deltaSec, 0, maxStart, 0).toFixed(2)) };
      const primary = primaryEffectInstance(item);
      if (primary) primary.start = item.effectSettings.start;
      syncEffectMirror(item);
    } else if (moveDrag.type === "transition") {
      const item = findItem(moveDrag.id, "clip");
      if (!item) return;
      const td = clamp(item.transition?.duration, 0.05, 1.5, 0.45);
      item.transition = { ...item.transition, start: Number(clamp(moveDrag.originStart + deltaSec, -td, -0.05, -td).toFixed(2)) };
      normalizeTransitionInstances(item).forEach((t) => { t.start = item.transition.start; });
      syncTransitionMirror(item);
    } else if (moveDrag.type === "text" || moveDrag.type === "audio") {
      const item = findItem(moveDrag.id, moveDrag.kind);
      if (!item) return;
      item.start = Number(Math.max(0, moveDrag.originStart + deltaSec).toFixed(2));
    } else if (moveDrag.type === "video") {
      const draggedClipItem = findItem(moveDrag.id, "clip");
      if (draggedClipItem && clipTrack(draggedClipItem) > 0) {
        draggedClipItem.start = Number(Math.max(0, moveDrag.originStart + deltaSec).toFixed(2));
        resolveTrackOverlaps(clipTrack(draggedClipItem));
        renderTimeline();
        renderInspector();
        return;
      }
      const visuals = visualClips();
      const idx = visuals.findIndex((c) => c.id === moveDrag.id);
      if (idx < 0) return;
      const rect = $("cutTimelineInner").getBoundingClientRect();
      const pointerSec = Math.max(0, (event.clientX - rect.left - 62) / PX_PER_SECOND);
      let targetIdx = idx;
      for (let i = 0; i < visuals.length; i += 1) {
        const s = visualStart(i);
        const mid = s + clipDuration(visuals[i]) / 2;
        if (i < idx && pointerSec < mid) { targetIdx = i; break; }
        if (i > idx && pointerSec > mid) { targetIdx = i; }
      }
      if (targetIdx !== idx) {
        const movedClip = visuals[idx];
        const targetClip = visuals[targetIdx];
        const fromAll = state.project.clips.indexOf(movedClip);
        const toAll = state.project.clips.indexOf(targetClip);
        if (fromAll >= 0 && toAll >= 0) {
          state.project.clips.splice(fromAll, 1);
          state.project.clips.splice(toAll, 0, movedClip);
        }
      }
    }
    renderTimeline();
    renderInspector();
  });
  $("cutTimelineInner").addEventListener("pointerup", (event) => finishMoveDrag(event));
  $("cutTimelineInner").addEventListener("pointercancel", (event) => finishMoveDrag(event, true));
  window.addEventListener("pointerup", (event) => finishMoveDrag(event));

  if (window.CapriAutosave) {
    window.CapriAutosave.register("cut", {
      capture: function () { try { if (typeof persist === "function") persist(); } catch (e) {} return null; },
      restore: function () { return false; }
    });
  }
  window.CapriCut = { open, close };
})();
