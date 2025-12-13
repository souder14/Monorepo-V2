# Design System Documentation

This document serves as the single source of truth for the application's design system, including color palettes, typography, gradients, shadow effects, and animation definitions.

## 1. Colors

The application uses a semantic color system defined in `globals.css` and `tailwind.config.js`. It supports both Light and Dark modes.

### Base Colors (Semantic)

These colors adapt automatically based on the theme (Light/Dark).

| Token | Light Mode Value (RGB) | Dark Mode Value (RGB) | Description |
|-------|----------------------|---------------------|-------------|
| `--background` | `255 255 255` (White) | `10 10 11` (Deep Black) | Page background |
| `--foreground` | `10 10 11` (Deep Black) | `255 255 255` (White) | Primary text color |
| `--card` | `255 255 255` (White) | `18 18 20` (Dark Gray) | Surface color for cards |
| `--card-foreground` | `10 10 11` (Deep Black) | `255 255 255` (White) | Text on cards |
| `--border` | `228 228 231` (Gray-200) | `39 39 42` (Gray-800) | Borders and dividers |
| `--muted` | `244 244 245` (Gray-100) | `39 39 42` (Gray-800) | Secondary backgrounds |
| `--muted-foreground` | `113 113 122` (Gray-500) | `161 161 170` (Gray-400) | Sceondary/disabled text |

### Primary Brand Color Palette

The primary brand color is a Sky Blue (`#0ea5e9` base).

| Shade | Hex Code | Usage |
|-------|----------|-------|
| 50 | `#f0f9ff` | Subtle background hints |
| 100 | `#e0f2fe` | Light accents |
| 200 | `#bae6fd` | |
| 300 | `#7dd3fc` | |
| 400 | `#38bdf8` | **Focus rings / Active states** |
| 500 | `#0ea5e9` | **Primary Brand Color** (Buttons, Links) |
| 600 | `#0284c7` | Hover states |
| 700 | `#0369a1` | |
| 800 | `#075985` | |
| 900 | `#0c4a6e` | |
| 950 | `#082f49` | |

## 2. Typography

**Font Family**: `Plus Jakarta Sans` (sans-serif)
- Fallback: `sans-serif`
- CSS Variable: `--font-plus-jakarta-sans`

## 3. Visual Effects & Patterns

The application utilizes CSS background patterns to add texture and depth.

### Background Patterns
- **Noise Texture** (`.bg-noise`):
  - Uses an SVG filter (`feTurbulence`) to create a subtle grain effect.
  - Opacity: 0.05
- **Grid Pattern** (`.bg-grid`):
  - Linear gradient creating a 40x40px grid.
  - Color: `rgb(var(--border) / 0.5)`
- **Dot Pattern** (`.bg-dots`):
  - Radial gradient creating a 20x20px polkadot grid.
  - Color: `rgb(var(--foreground) / 0.15)`

## 4. Animations

Custom Tailwind animations defined in `tailwind.config.js`.

### Keyframe Animations
| Name | Duration | Timing | Description |
|------|----------|--------|-------------|
| `animate-blob` | 7s | infinite | Moving blob effect for organic backgrounds |
| `animate-fade-in` | 0.5s | ease-out | Simple opacity fade from 0 to 1 |
| `animate-slide-up` | 0.5s | ease-out | Fades in and translates Y from 20px to 0 |
| `animate-slide-in-right` | 0.4s | ease-out | Fades in and translates X from 50px to 0 |
| `animate-slide-in-left` | 0.4s | ease-out | Fades in and translates X from -50px to 0 |
| `animate-wave` | 2.5s | ease-in-out (inf) | Waving hand rotation (-8deg to 14deg) |

### Scroll-Triggered Utilities (`globals.css`)
Classes for animating elements as they enter the viewport (requires JS observer).
- `.scroll-animate`: Slide up + Fade
- `.scroll-animate-left`: Slide right + Fade
- `.scroll-animate-right`: Slide left + Fade
- `.scroll-animate-scale`: Scale up (0.9 -> 1) + Fade
- **Modifier**: `.in-view` triggers the active state.

### Staggered Delays
Helpers for sequential animations on children.
- `.stagger-100`: Adds increasing delays (100ms, 200ms...) to first 6 children.
- `.animation-delay-[100-4000]`: Custom utility classes for specific delay timings.

## 5. Dark Mode Strategy

- **Method**: Class-based (`darkMode: 'class'`).
- **Implementation**: Toggling the `.dark` class on the `html` or body element switches the CSS variables for colors, instantly retheming the entire UI described in Section 1.
