---
name: Rally One
description: A full-window rally cockpit with warm orange signals over deep teal scenery overlays.
colors:
  accent: "#f57446"
  accent-hover: "#ff9b75"
  ink: "#142329"
  text: "#f5f2e9"
  muted: "#c0ccc7"
  line: "#f5f2e933"
  panel: "#142b32"
  glass: "#142329aa"
typography:
  display:
    fontFamily: "Barlow, sans-serif"
    fontSize: "clamp(44px, 4.6vw, 66px)"
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Barlow, sans-serif"
    fontSize: "21px"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "0.01em"
  body:
    fontFamily: "DM, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
  button:
    fontFamily: "Barlow, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    letterSpacing: "0.07em"
  speed:
    fontFamily: "Barlow, sans-serif"
    fontSize: "100px"
    fontWeight: 700
    lineHeight: 0.78
    letterSpacing: "-0.03em"
rounded:
  touch: "10px"
spacing:
  compact: "10px"
  control-gap: "20px"
  section-gap: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    padding: "17px 22px"
    width: "100%"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    typography: "{typography.button}"
    padding: "17px 22px"
    width: "100%"
  result-panel:
    backgroundColor: "{colors.panel}"
    padding: "36px"
    width: "min(90vw, 430px)"
  touch-control:
    backgroundColor: "{colors.glass}"
    textColor: "#fff"
    rounded: "{rounded.touch}"
    width: "54px"
    height: "62px"
---

# Design System: Rally One

## Overview

**Creative North Star: "The Rally Cockpit"**

This is a descriptive name for the existing interface, not a new visual direction. Procedural Three.js scenery fills the window; the interface supplies clear racing information through condensed type, warm orange accents and dark teal overlays. Keep the car and road visually dominant. The presentation is an independent simcade game, not an AAA realism claim.

**Key Characteristics:**
- Full-window scenery with anchored information around its edges.
- Condensed display type paired with quiet, compact supporting text.
- Orange actions and progress against teal surfaces and pale text.
- Square menu geometry with rounded touch controls.

## Colors

The palette combines warm signals with cool, dark surroundings. Frontmatter records the source values from `src/style.css`; translucent colors retain their CSS alpha values.

- **Primary — Rally orange:** start/resume actions, brand emphasis, stage numbers, selected surface labels, route marker and progress fills. The lighter orange is the primary-button hover state.
- **Neutral — Deep teal ink:** page background and the base of transparent HUD surfaces. The panel variant distinguishes pause and finish content.
- **Neutral — Warm pale text:** main labels, figures and rules. Muted sage text carries descriptions and secondary information; translucent pale lines separate stage options and secondary actions.

## Typography

Local Barlow Condensed font files are registered under the CSS family alias `Barlow` at weights 600, 700 and 800. Local DM Sans files use the alias `DM` at weights 400 and 600. Preserve those aliases in code. Some current captions request weight 500, which has no dedicated local face.

Barlow carries the brand, headlines, stage titles, actions and instrument numerals. DM carries explanatory text and small labels. The main headline uses the display token; the stage title uses the title token. The speed readout uses the speed token and tabular numerals; timers also use tabular numerals. Small captions range from 8–12px with generous tracking, while uppercase action labels remain condensed and strong.

## Layout

The application occupies the full viewport with document scrolling disabled. The desktop menu places its header at 4vw/4vh and its main column at 4vw, with a width of `min(38vw, 460px)`. Car information occupies the upper right; stage details sit across the lower right. Four stage choices form a single separated list above one full-width start action.

The driving HUD anchors stage information at the top, pacenotes near the top center, the map to the right, speed/gear/time at the lower left and optional telemetry at the lower right. A thin progress strip spans the bottom. Overlay layers leave the central road visible.

At widths up to 700px, menu content uses 24px side gutters, car captions and detailed stage prose disappear, instruments shrink and rise above touch controls, and pacenotes move below the top bar. Short mobile screens allow the menu to scroll. Additional media rules cover wide screens from 1500px, desktop heights up to 730px, and landscape heights up to 500px. Preserve these height adaptations as well as the width breakpoint.

## Elevation & Depth

Depth comes primarily from the live 3D scene, directional menu gradients and translucent HUD blocks. Pause and finish use a dark scrim and 7px background blur. Text shadows keep instruments readable over scenery; the map uses a small drop shadow. Menu actions and panels do not use card shadows.

## Shapes

Stage rows, menu actions, HUD panels and result panels use square geometry and thin rules. Touch buttons are the deliberate rounded exception. Inline icons are simple stroked SVGs; the tiny orange square beside the title echoes the same angular language.

## Components

- **Primary actions:** full-width orange rectangles with dark labels; hover lightens the fill. Secondary actions retain the same typography and padding with a transparent fill and a thin pale border. Keyboard focus uses a white 2px outline offset by 4px.
- **Stage selection:** three columns for number, stage information and surface label. Horizontal rules separate choices; a subtle pale fill and orange surface label identify the pressed option. Keep `aria-pressed` synchronized with selection.
- **HUD instruments:** oversized tabular speed, smaller gear and timer, and slender orange RPM/progress bars. Most HUD content ignores pointer events; the pause button remains interactive.
- **Pacenotes and route map:** a pale yellow direction symbol with a short instruction and distance; an SVG route with an orange position marker. They remain independent of speech availability.
- **Tire telemetry:** a compact translucent block with a two-by-two wheel grid, numeric readings, thin bars and a bodywork dirt caption. It is optional rather than permanently competing with the road.
- **Pause and finish:** a centered teal panel with a prominent headline, stacked actions and a large final time where relevant.
- **Touch controls:** separate steering and pedal groups, rounded translucent buttons, a taller orange throttle and a solid orange pressed state. Keep `touch-action: none` and visible labels/icons.

Color transitions last 160ms for actions and 180ms for stage rows. `prefers-reduced-motion: reduce` disables CSS transitions; it does not disable game rendering or camera movement.

## Do's and Don'ts

### Do:
- Do preserve the orange/teal palette and the local Barlow/DM font pairing.
- Do keep the road readable between compact, anchored HUD groups.
- Do retain visible keyboard focus, selected-stage state and pressed touch feedback.
- Do check narrow and short viewports when adding controls or text.

### Don't:
- Don't turn the square menu and HUD into a collection of rounded cards.
- Don't add decorative overlays that obscure the driving view.
- Don't describe the current rendering or simulation as AAA or photorealistic.
