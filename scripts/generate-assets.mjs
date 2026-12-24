#!/usr/bin/env node
/**
 * Minimal Apple Liquid Glass SVG Generator
 * - Transparent SVG canvases (zero background fills)
 * - ZERO <linearGradient> or <radialGradient> anywhere
 * - Editorial typography pairing: Newsreader (serif display & headings)
 *   + Public Sans (clean neo-grotesque UI) + ui-monospace (dates & codes)
 *   embedded via GitHub <img>-safe base64 WOFF2 @font-face rules
 * - Subtle optical Liquid Glass + staggered CSS @keyframes specular sheen
 * - Authentic official brand & institutional logos
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderBrandIcon } from './brand-icons.mjs';
import { renderOrgLogoBadge } from './org-logos.mjs';
import {
  fontFaceNewsreaderHero,
  fontFaceNewsreaderHeadings,
  fontFacePublicSans,
} from './fonts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '..', 'assets');

const FONT_SERIF = "'Newsreader', Georgia, 'Times New Roman', serif";
const FONT_SANS =
  "'Public Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_MONO =
  "ui-monospace, 'SF Mono', 'Cascadia Code', Menlo, Monaco, Consolas, monospace";

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Proportional text width estimator calibrated for Public Sans (slightly wider
 * neo-grotesque proportions than SF Pro) with safety margin.
 */
function estimateTextWidth(text, fontSize, { mono = false, weight = 500, letterSpacingEm = 0 } = {}) {
  if (mono) {
    return Math.ceil(text.length * fontSize * (0.60 + letterSpacingEm) * 1.06);
  }
  const weightScale = weight >= 600 ? 1.04 : 1.0;
  let units = 0;
  for (const ch of text) {
    if ("ilI1|!.,:; '`·".includes(ch)) units += 0.30;
    else if ('fjrt()-/'.includes(ch)) units += 0.38;
    else if ('mwMW'.includes(ch)) units += 0.87;
    else if (ch >= 'A' && ch <= 'Z') units += 0.70;
    else if (ch >= '0' && ch <= '9') units += 0.59;
    else units += 0.55;
  }
  const tracking = Math.max(0, text.length - 1) * letterSpacingEm;
  return Math.ceil((units * weightScale + tracking) * fontSize * 1.06);
}

function writeSvg(filename, svgContent) {
  if (/<(linear|radial)Gradient\b/i.test(svgContent)) {
    throw new Error(`Gradient element detected in ${filename} — gradients are disallowed!`);
  }
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  const target = path.join(ASSETS_DIR, filename);
  fs.writeFileSync(target, svgContent.trim() + '\n', 'utf8');
  return target;
}

// ---------------------------------------------------------------------------
// Theme Tokens (Pure Neutral Transparent Liquid Glass — ZERO Gradients)
// ---------------------------------------------------------------------------

const THEMES = {
  dark: {
    glassFill: '#ffffff',
    glassFillOp: 0.038,
    glassBorder: '#ffffff',
    glassBorderOp: 0.115,
    glassTopSpec: '#ffffff',
    glassTopSpecOp: 0.24,
    glassInnerBevelOp: 0,

    pillFill: '#ffffff',
    pillFillOp: 0.045,
    pillBorder: '#ffffff',
    pillBorderOp: 0.11,
    pillTopSpec: '#ffffff',
    pillTopSpecOp: 0.22,

    sheenWideOp: 0.036,
    sheenThinOp: 0.072,
    rimGlintOp: 0.42,

    shadowColor: '#000000',
    shadowOp: 0.24,

    textPrimary: '#f0f6fc',
    textHeading: '#dce4ee',
    textSecondary: '#8b949e',
    textMuted: '#6e7681',
    divider: '#ffffff',
    dividerOp: 0.075,

    emerald: '#3fb950',
    emeraldText: '#56d364',
    arrowColor: '#6e7681',
  },

  light: {
    glassFill: '#f1f5f9',
    glassFillOp: 0.50,
    glassBorder: '#0f172a',
    glassBorderOp: 0.095,
    glassTopSpec: '#ffffff',
    glassTopSpecOp: 0.96,
    glassInnerBevelOp: 0.72,

    pillFill: '#f8fafc',
    pillFillOp: 0.78,
    pillBorder: '#0f172a',
    pillBorderOp: 0.095,
    pillTopSpec: '#ffffff',
    pillTopSpecOp: 0.98,

    sheenWideOp: 0.34,
    sheenThinOp: 0.62,
    rimGlintOp: 0.98,

    shadowColor: '#0f172a',
    shadowOp: 0.05,

    textPrimary: '#0f172a',
    textHeading: '#1e293b',
    textSecondary: '#475569',
    textMuted: '#64748b',
    divider: '#0f172a',
    dividerOp: 0.075,

    emerald: '#10b981',
    emeraldText: '#059669',
    arrowColor: '#94a3b8',
  },
};

// ---------------------------------------------------------------------------
// Shared Gradient-Free Liquid Glass Surface & Animation Primitives
// ---------------------------------------------------------------------------

function glassShadowFilter(id, mode, { dy = 2, blur = 3 } = {}) {
  const t = THEMES[mode];
  return `<filter id="${id}" x="-6%" y="-14%" width="112%" height="138%">
      <feDropShadow dx="0" dy="${dy}" stdDeviation="${blur}" flood-color="${t.shadowColor}" flood-opacity="${t.shadowOp}" />
    </filter>`;
}

function buildSheenAnimation({
  id,
  mode,
  x,
  y,
  w,
  h,
  rx,
  delaySec = 0.8,
  durationSec = 9.0,
  compact = false,
}) {
  const t = THEMES[mode];
  const isLight = mode === 'light';
  const wideW = compact ? 18 : 28;
  const thinW = compact ? 4 : 6;
  const gap = compact ? 3 : 4;
  const skewSlack = Math.ceil(h * 0.5) + wideW + thinW + 24;
  const startX = Math.round(x - skewSlack);
  const endX = Math.round(x + w + skewSlack);

  const glintLen = compact ? 34 : Math.min(96, Math.round(w * 0.22));
  const specInset = Math.min(rx, Math.round(w * 0.22));
  const specY = isLight ? y + 1.4 : y + 1.0;

  const style = `
    @keyframes sheen-${id} {
      0%, 1% { transform: translateX(${startX}px); opacity: 0; }
      3% { opacity: 1; }
      17% { opacity: 1; }
      19%, 100% { transform: translateX(${endX}px); opacity: 0; }
    }
    .sheen-${id} {
      animation: sheen-${id} ${durationSec}s cubic-bezier(0.25, 0.1, 0.25, 1) ${delaySec}s infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .sheen-${id} { animation: none !important; opacity: 0 !important; }
    }`;

  const clipDef = `
    <clipPath id="${id}-clip">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" />
    </clipPath>
    <clipPath id="${id}-rim-clip">
      <rect x="${x + specInset}" y="${y}" width="${Math.max(10, w - specInset * 2)}" height="4" />
    </clipPath>`;

  const markup = `
  <g clip-path="url(#${id}-clip)">
    <g class="sheen-${id}" opacity="0">
      <g transform="translate(0, ${y - 6}) skewX(-24)">
        <rect x="0" y="0" width="${wideW}" height="${h + 12}" fill="#ffffff" fill-opacity="${t.sheenWideOp}" />
        <rect x="${wideW + gap}" y="0" width="${thinW}" height="${h + 12}" fill="#ffffff" fill-opacity="${t.sheenThinOp}" />
      </g>
    </g>
  </g>
  <g clip-path="url(#${id}-rim-clip)">
    <g class="sheen-${id}" opacity="0">
      <line x1="0" y1="${specY}" x2="${glintLen}" y2="${specY}" stroke="#ffffff" stroke-opacity="${t.rimGlintOp}" stroke-width="1.2" stroke-linecap="round" />
    </g>
  </g>`;

  return { style, clipDef, markup };
}

function buildPulseDot({ id, cx, cy, r = 3.0, color }) {
  const style = `
    @keyframes pulse-${id} {
      0% { transform: scale(1); opacity: 0.55; }
      70% { transform: scale(2.45); opacity: 0; }
      100% { transform: scale(2.45); opacity: 0; }
    }
    .pulse-${id} {
      animation: pulse-${id} 2.8s ease-out infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .pulse-${id} { animation: none !important; opacity: 0 !important; }
    }`;

  const markup = `
  <g transform="translate(${cx}, ${cy})">
    <circle class="pulse-${id}" cx="0" cy="0" r="${r}" fill="none" stroke="${color}" stroke-width="1.25" opacity="0" />
    <circle cx="0" cy="0" r="${r}" fill="${color}" />
  </g>`;

  return { style, markup };
}

function glassRect({ mode, x, y, w, h, rx, filterId = null, pill = false }) {
  const t = THEMES[mode];
  const isLight = mode === 'light';
  const fill = pill ? t.pillFill : t.glassFill;
  const fillOp = pill ? t.pillFillOp : t.glassFillOp;
  const border = pill ? t.pillBorder : t.glassBorder;
  const borderOp = pill ? t.pillBorderOp : t.glassBorderOp;
  const topSpec = pill ? t.pillTopSpec : t.glassTopSpec;
  const topSpecOp = pill ? t.pillTopSpecOp : t.glassTopSpecOp;

  const filterAttr = filterId ? ` filter="url(#${filterId})"` : '';
  const specInset = Math.min(rx, Math.round(w * 0.25));
  const specY = isLight ? y + 1.4 : y + 1.0;

  return `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" fill-opacity="${fillOp}"${filterAttr} />
  ${
    isLight && !pill
      ? `<rect x="${x + 1.25}" y="${y + 1.25}" width="${w - 2.5}" height="${h - 2.5}" rx="${Math.max(1, rx - 1.25)}" fill="none" stroke="#ffffff" stroke-opacity="${t.glassInnerBevelOp}" stroke-width="1" />`
      : ''
  }
  <rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${rx - 0.5}" fill="none" stroke="${border}" stroke-opacity="${borderOp}" stroke-width="1" />
  <line x1="${x + specInset}" y1="${specY}" x2="${x + w - specInset}" y2="${specY}" stroke="${topSpec}" stroke-opacity="${topSpecOp}" stroke-width="0.9" stroke-linecap="round" />`;
}

// ---------------------------------------------------------------------------
// 1. Editorial Transparent Header (820 x 74) — Newsreader Display + 3 Floating Colored Glass Tags
// ---------------------------------------------------------------------------

function generateHeader(mode) {
  const t = THEMES[mode];
  const isDark = mode === 'dark';
  const W = 820;
  const H = 74;
  const pulse = buildPulseDot({ id: `hdr-${mode}`, cx: 9, cy: 57, r: 3.1, color: t.emerald });

  const tags = [
    {
      label: 'Cloud',
      fill: '#38bdf8',
      fillOp: isDark ? 0.11 : 0.09,
      stroke: '#38bdf8',
      strokeOp: isDark ? 0.32 : 0.30,
      dot: isDark ? '#38bdf8' : '#0284c7',
      text: isDark ? '#7dd3fc' : '#0369a1',
      dur: '4.0s',
      delay: '0s',
    },
    {
      label: 'DevOps',
      fill: '#34d399',
      fillOp: isDark ? 0.11 : 0.09,
      stroke: '#34d399',
      strokeOp: isDark ? 0.32 : 0.30,
      dot: isDark ? '#34d399' : '#059669',
      text: isDark ? '#6ee7b7' : '#047857',
      dur: '4.2s',
      delay: '-1.4s',
    },
    {
      label: 'Software Engineering',
      fill: '#818cf8',
      fillOp: isDark ? 0.12 : 0.09,
      stroke: '#818cf8',
      strokeOp: isDark ? 0.34 : 0.30,
      dot: isDark ? '#818cf8' : '#4f46e5',
      text: isDark ? '#c7d2fe' : '#4338ca',
      dur: '4.4s',
      delay: '-2.8s',
    },
  ];

  const tagH = 26;
  const tagRx = 13;
  const tagY = 12; // 12px top room so -3.5px float never clips
  const tagGap = 8;
  const specOp = isDark ? 0.28 : 0.85;

  const sizedTags = tags.map((tag) => {
    const tw = estimateTextWidth(tag.label, 11.5, { weight: 500 });
    // left pad (10) + dot (6) + gap (6) + text + right pad (11)
    const w = Math.max(60, 10 + 6 + 6 + tw + 11);
    return { ...tag, w };
  });

  const totalTagsW =
    sizedTags.reduce((acc, item) => acc + item.w, 0) + tagGap * (sizedTags.length - 1);
  let curX = W - 4 - totalTagsW;

  const floatCss = `
    @keyframes float-tag {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-3.5px); }
    }
    ${sizedTags
      .map(
        (tag, i) =>
          `.ftag-${i} { animation: float-tag ${tag.dur} ease-in-out ${tag.delay} infinite; }`
      )
      .join('\n    ')}
    @media (prefers-reduced-motion: reduce) {
      .ftag-0, .ftag-1, .ftag-2 { animation: none !important; transform: none !important; }
    }`;

  const tagsSvg = sizedTags
    .map((tag, i) => {
      const x = curX;
      curX += tag.w + tagGap;
      const midY = tagY + tagH / 2;
      const specInset = Math.min(tagRx, Math.round(tag.w * 0.25));
      return `
  <g class="ftag-${i}">
    <rect x="${x}" y="${tagY}" width="${tag.w}" height="${tagH}" rx="${tagRx}" fill="${tag.fill}" fill-opacity="${tag.fillOp}" />
    <rect x="${x + 0.5}" y="${tagY + 0.5}" width="${tag.w - 1}" height="${tagH - 1}" rx="${tagRx - 0.5}" fill="none" stroke="${tag.stroke}" stroke-opacity="${tag.strokeOp}" stroke-width="1" />
    <line x1="${x + specInset}" y1="${tagY + 1.1}" x2="${x + tag.w - specInset}" y2="${tagY + 1.1}" stroke="#ffffff" stroke-opacity="${specOp}" stroke-width="0.85" stroke-linecap="round" />
    <circle cx="${x + 12.5}" cy="${midY}" r="2.6" fill="${tag.dot}" />
    <text x="${x + 21}" y="${midY + 4}" fill="${tag.text}" font-family="${FONT_SANS}" font-size="11.5" font-weight="500" letter-spacing="-0.005em">${esc(tag.label)}</text>
  </g>`;
    })
    .join('');

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Emayan Vadivel — Cloud, DevOps, Software Engineering · DevOps Engineer at Government of Nova Scotia">
  <style>${fontFaceNewsreaderHero()}${fontFacePublicSans()}${pulse.style}${floatCss}
  </style>
  <text x="4" y="35" fill="${t.textPrimary}" font-family="${FONT_SERIF}" font-size="33" font-weight="600" letter-spacing="-0.015em">Emayan Vadivel</text>
  ${tagsSvg}
  ${pulse.markup}
  <text x="19" y="61" fill="${t.textSecondary}" font-family="${FONT_SANS}" font-size="13.5" font-weight="400" letter-spacing="-0.005em">DevOps Engineer · Government of Nova Scotia · Canada</text>
</svg>
`;
}

// ---------------------------------------------------------------------------
// 2. Compact Experience Liquid Glass Card (820 x 187) with 34x34 White Square Badges
// ---------------------------------------------------------------------------

function generateExperience(mode) {
  const t = THEMES[mode];
  const W = 820;
  const H = 187;
  const cx = 4;
  const cy = 28;
  const cw = 812;
  const rowH = 50;
  const ch = rowH * 3; // 150
  const rx = 14;

  const badgeX = cx + 14; // 18 (locked vertical badge rail)
  const badgeSize = 34;
  const textX = badgeX + badgeSize + 14; // 66 (locked vertical text rail)

  const sheen = buildSheenAnimation({
    id: `exp-${mode}`,
    mode,
    x: cx,
    y: cy,
    w: cw,
    h: ch,
    rx,
    delaySec: 0.6,
    durationSec: 9.0,
  });

  const presentPulse = buildPulseDot({
    id: `exp-dot-${mode}`,
    cx: cx + cw - 76,
    cy: cy + rowH / 2,
    r: 2.8,
    color: t.emerald,
  });

  const roles = [
    {
      logo: 'nova-scotia',
      title: 'DevOps Engineer',
      org: 'Government of Nova Scotia',
      period: 'Present',
      current: true,
    },
    {
      logo: 'wipro',
      title: 'Software Engineer (DevOps)',
      org: 'Wipro',
      period: 'Jul 2024 – May 2025',
      current: false,
    },
    {
      logo: 'daltrac',
      title: 'Cloud Engineer Co-op',
      org: 'DalTRAC',
      period: 'Jan 2024 – Apr 2024',
      current: false,
    },
  ];

  const rowsSvg = roles
    .map((role, idx) => {
      const ry = cy + idx * rowH;
      const midY = ry + rowH / 2;
      const badgeY = ry + (rowH - badgeSize) / 2;
      const divider =
        idx < roles.length - 1
          ? `<line x1="${badgeX}" y1="${ry + rowH}" x2="${cx + cw - 18}" y2="${ry + rowH}" stroke="${t.divider}" stroke-opacity="${t.dividerOp}" stroke-width="1" />`
          : '';

      const rightSvg = role.current
        ? `
      ${presentPulse.markup}
      <text x="${cx + cw - 18}" y="${midY + 4}" text-anchor="end" fill="${t.emeraldText}" font-family="${FONT_MONO}" font-size="11.5" font-weight="500">Present</text>`
        : `
      <text x="${cx + cw - 18}" y="${midY + 4}" text-anchor="end" fill="${t.textMuted}" font-family="${FONT_MONO}" font-size="11.5" font-weight="400">${esc(role.period)}</text>`;

      return `
    <g>
      ${renderOrgLogoBadge(role.logo, mode, badgeX, badgeY, badgeSize, 8)}
      <text x="${textX}" y="${midY + 4.3}" font-family="${FONT_SANS}" font-size="13.5" letter-spacing="-0.008em">
        <tspan fill="${t.textPrimary}" font-weight="600">${esc(role.title)}</tspan>
        <tspan fill="${t.textMuted}" font-weight="400">  ·  </tspan>
        <tspan fill="${t.textSecondary}" font-weight="400">${esc(role.org)}</tspan>
      </text>
      ${rightSvg}
      ${divider}
    </g>`;
    })
    .join('');

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Experience: DevOps Engineer at Government of Nova Scotia (Present), Software Engineer (DevOps) at Wipro (Jul 2024 – May 2025), Cloud Engineer Co-op at DalTRAC (Jan 2024 – Apr 2024)">
  <style>${fontFaceNewsreaderHeadings()}${fontFacePublicSans()}${sheen.style}${presentPulse.style}
  </style>
  <defs>
    ${glassShadowFilter(`exp-sh-${mode}`, mode, { dy: 2, blur: 3 })}
    ${sheen.clipDef}
  </defs>

  <text x="4" y="16" fill="${t.textHeading}" font-family="${FONT_SERIF}" font-size="16" font-weight="600" letter-spacing="-0.01em">Experience</text>

  ${glassRect({ mode, x: cx, y: cy, w: cw, h: ch, rx, filterId: `exp-sh-${mode}` })}
  ${sheen.markup}
  ${rowsSvg}
</svg>
`;
}

// ---------------------------------------------------------------------------
// 3. Compact Education Liquid Glass Card (820 x 137) with 34x34 White Square Badges
// ---------------------------------------------------------------------------

function generateEducation(mode) {
  const t = THEMES[mode];
  const W = 820;
  const H = 137;
  const cx = 4;
  const cy = 28;
  const cw = 812;
  const rowH = 50;
  const ch = rowH * 2; // 100
  const rx = 14;

  const badgeX = cx + 14; // 18 (locked to Experience badge rail)
  const badgeSize = 34;
  const textX = badgeX + badgeSize + 14; // 66 (locked to Experience text rail)

  const sheen = buildSheenAnimation({
    id: `edu-${mode}`,
    mode,
    x: cx,
    y: cy,
    w: cw,
    h: ch,
    rx,
    delaySec: 1.05,
    durationSec: 9.0,
  });

  const degrees = [
    {
      logo: 'dalhousie',
      degree: 'Master of Applied Computer Science',
      school: 'Dalhousie University',
      year: '2024',
    },
    {
      logo: 'jeppiaar',
      degree: 'B.E. Computer Science & Engineering',
      school: 'Jeppiaar Engineering College',
      year: '2022',
    },
  ];

  const rowsSvg = degrees
    .map((item, idx) => {
      const ry = cy + idx * rowH;
      const midY = ry + rowH / 2;
      const badgeY = ry + (rowH - badgeSize) / 2;
      const divider =
        idx < degrees.length - 1
          ? `<line x1="${badgeX}" y1="${ry + rowH}" x2="${cx + cw - 18}" y2="${ry + rowH}" stroke="${t.divider}" stroke-opacity="${t.dividerOp}" stroke-width="1" />`
          : '';

      return `
    <g>
      ${renderOrgLogoBadge(item.logo, mode, badgeX, badgeY, badgeSize, 8)}
      <text x="${textX}" y="${midY + 4.3}" font-family="${FONT_SANS}" font-size="13.5" letter-spacing="-0.008em">
        <tspan fill="${t.textPrimary}" font-weight="600">${esc(item.degree)}</tspan>
        <tspan fill="${t.textMuted}" font-weight="400">  ·  </tspan>
        <tspan fill="${t.textSecondary}" font-weight="400">${esc(item.school)}</tspan>
      </text>
      <text x="${cx + cw - 18}" y="${midY + 4}" text-anchor="end" fill="${t.textMuted}" font-family="${FONT_MONO}" font-size="11.5" font-weight="400">${esc(item.year)}</text>
      ${divider}
    </g>`;
    })
    .join('');

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Education: Master of Applied Computer Science at Dalhousie University (2024), B.E. Computer Science &amp; Engineering at Jeppiaar Engineering College (2022)">
  <style>${fontFaceNewsreaderHeadings()}${fontFacePublicSans()}${sheen.style}
  </style>
  <defs>
    ${glassShadowFilter(`edu-sh-${mode}`, mode, { dy: 2, blur: 3 })}
    ${sheen.clipDef}
  </defs>

  <text x="4" y="16" fill="${t.textHeading}" font-family="${FONT_SERIF}" font-size="16" font-weight="600" letter-spacing="-0.01em">Education</text>

  ${glassRect({ mode, x: cx, y: cy, w: cw, h: ch, rx, filterId: `edu-sh-${mode}` })}
  ${sheen.markup}
  ${rowsSvg}
</svg>
`;
}

// ---------------------------------------------------------------------------
// 4. Technical Skills — Transparent Canvas + Official Logo Liquid Glass Pills (820 x 182)
// ---------------------------------------------------------------------------

function generateSkills(mode) {
  const t = THEMES[mode];
  const W = 820;
  const H = 182;

  const categories = [
    {
      label: 'Cloud',
      items: [
        { name: 'Azure', icon: 'azure' },
        { name: 'AWS', icon: 'aws' },
      ],
    },
    {
      label: 'DevOps',
      items: [
        { name: 'Docker', icon: 'docker' },
        { name: 'Kubernetes', icon: 'kubernetes' },
        { name: 'Terraform', icon: 'terraform' },
        { name: 'Ansible', icon: 'ansible' },
        { name: 'Jenkins', icon: 'jenkins' },
        { name: 'GitLab', icon: 'gitlab' },
        { name: 'GitHub Actions', icon: 'githubactions' },
      ],
    },
    {
      label: 'Languages',
      items: [
        { name: 'Python', icon: 'python' },
        { name: 'Java', icon: 'java' },
        { name: 'JavaScript', icon: 'javascript' },
        { name: 'Go', icon: 'go' },
        { name: 'Bash', icon: 'bash' },
      ],
    },
    {
      label: 'Tooling',
      items: [
        { name: 'Prometheus', icon: 'prometheus' },
        { name: 'Grafana', icon: 'grafana' },
        { name: 'Git', icon: 'git' },
        { name: 'GitHub', icon: 'github' },
        { name: 'YAML', icon: 'yaml' },
        { name: 'VS Code', icon: 'vscode' },
      ],
    },
  ];

  const startY = 30;
  const rowPitch = 37;
  const pillsStartX = 84;
  const maxRightX = W - 4; // 816
  const pillH = 29;
  const pillRx = 10;
  const pillGap = 6;
  const iconSize = 15;

  const rowsSvg = categories
    .map((cat, rIdx) => {
      const py = startY + rIdx * rowPitch;
      const midY = py + pillH / 2;

      let curX = pillsStartX;
      const pills = cat.items
        .map((item) => {
          const tw = estimateTextWidth(item.name, 12, { weight: 500 });
          const pw = Math.max(58, 10 + iconSize + 7 + tw + 11);
          const x = curX;
          curX += pw + pillGap;
          if (x + pw > maxRightX) {
            throw new Error(
              `Skills row "${cat.label}" overflowed horizontally: ${x + pw} > ${maxRightX} on "${item.name}"`
            );
          }

          const iconX = x + 10;
          const iconY = +(py + (pillH - iconSize) / 2).toFixed(2);
          const textX = iconX + iconSize + 7;

          return `
      <g>
        ${glassRect({ mode, x, y: py, w: pw, h: pillH, rx: pillRx, filterId: `sk-sh-${mode}`, pill: true })}
        ${renderBrandIcon(item.icon, mode, iconX, iconY, iconSize)}
        <text x="${textX}" y="${midY + 4.2}" fill="${t.textPrimary}" font-family="${FONT_SANS}" font-size="12" font-weight="500" letter-spacing="-0.005em">${esc(item.name)}</text>
      </g>`;
        })
        .join('');

      return `
    <g>
      <text x="4" y="${midY + 4}" fill="${t.textMuted}" font-family="${FONT_SANS}" font-size="12" font-weight="500">${esc(cat.label)}</text>
      ${pills}
    </g>`;
    })
    .join('');

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Skills: Cloud (Azure, AWS), DevOps (Docker, Kubernetes, Terraform, Ansible, Jenkins, GitLab, GitHub Actions), Languages (Python, Java, JavaScript, Go, Bash), Tooling (Prometheus, Grafana, Git, GitHub, YAML, VS Code)">
  <style>${fontFaceNewsreaderHeadings()}${fontFacePublicSans()}
  </style>
  <defs>
    ${glassShadowFilter(`sk-sh-${mode}`, mode, { dy: 1.5, blur: 2 })}
  </defs>

  <text x="4" y="16" fill="${t.textHeading}" font-family="${FONT_SERIF}" font-size="16" font-weight="600" letter-spacing="-0.01em">Skills</text>

  ${rowsSvg}
</svg>
`;
}

// ---------------------------------------------------------------------------
// 5. Editorial Newsreader Section Headings (820 x 24) — Certifications & Socials
// ---------------------------------------------------------------------------

function generateSectionHeading(mode, label) {
  const t = THEMES[mode];
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="820" height="24" viewBox="0 0 820 24" role="img" aria-label="${esc(label)}">
  <style>${fontFaceNewsreaderHeadings()}
  </style>
  <text x="4" y="17" fill="${t.textHeading}" font-family="${FONT_SERIF}" font-size="16" font-weight="600" letter-spacing="-0.01em">${esc(label)}</text>
</svg>
`;
}

// ---------------------------------------------------------------------------
// 6. Compact Clickable Certification Liquid Glass Cards (202 x 82)
// ---------------------------------------------------------------------------

function generateCertCard(mode, cert) {
  const t = THEMES[mode];
  const W = 202;
  const H = 82;
  const cx = 4;
  const cy = 4;
  const cw = 194;
  const ch = 72;
  const rx = 13;

  const sheen = buildSheenAnimation({
    id: `cert-${cert.slug}-${mode}`,
    mode,
    x: cx,
    y: cy,
    w: cw,
    h: ch,
    rx,
    delaySec: cert.delay,
    durationSec: 9.0,
  });

  const isAws = cert.icon === 'aws';
  const iconSize = isAws ? 22 : 17;
  const iconX = cx + 14;
  const iconY = isAws ? cy + 10 : cy + 12;

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cert.code)} — ${esc(cert.fullTitle)} (Verify)">
  <style>${fontFacePublicSans()}${sheen.style}
  </style>
  <defs>
    ${glassShadowFilter(`cert-${cert.slug}-${mode}`, mode, { dy: 2, blur: 3 })}
    ${sheen.clipDef}
  </defs>

  ${glassRect({ mode, x: cx, y: cy, w: cw, h: ch, rx, filterId: `cert-${cert.slug}-${mode}` })}
  ${sheen.markup}

  ${renderBrandIcon(cert.icon, mode, iconX, iconY, iconSize)}
  <text x="${cx + cw - 13}" y="${cy + 23}" text-anchor="end" fill="${t.arrowColor}" font-family="${FONT_SANS}" font-size="12" font-weight="500">↗</text>

  <text x="${cx + 14}" y="${cy + 46}" fill="${t.textPrimary}" font-family="${FONT_MONO}" font-size="12.5" font-weight="600" letter-spacing="-0.01em">${esc(cert.code)}</text>
  <text x="${cx + 14}" y="${cy + 61}" fill="${t.textSecondary}" font-family="${FONT_SANS}" font-size="11.4" font-weight="400" letter-spacing="-0.005em">${esc(cert.shortTitle)}</text>
</svg>
`;
}

// ---------------------------------------------------------------------------
// 7. Compact Clickable Social Liquid Glass Pills (124 x 42)
// ---------------------------------------------------------------------------

function generateConnectPill(mode, item) {
  const t = THEMES[mode];
  const W = 124;
  const H = 42;
  const cx = 4;
  const cy = 4;
  const cw = 116;
  const ch = 32;
  const rx = 16;

  const sheen = buildSheenAnimation({
    id: `conn-${item.slug}-${mode}`,
    mode,
    x: cx,
    y: cy,
    w: cw,
    h: ch,
    rx,
    delaySec: item.delay,
    durationSec: 9.0,
    compact: true,
  });

  const iconSize = 14;
  const tw = estimateTextWidth(item.label, 12.2, { weight: 500 });
  const contentW = iconSize + 7 + tw;
  const startX = Math.round(cx + (cw - contentW) / 2);
  const iconY = +(cy + (ch - iconSize) / 2).toFixed(2);
  const textX = startX + iconSize + 7;
  const midY = cy + ch / 2;

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(item.label)}">
  <style>${fontFacePublicSans()}${sheen.style}
  </style>
  <defs>
    ${glassShadowFilter(`conn-${item.slug}-${mode}`, mode, { dy: 1.5, blur: 2.5 })}
    ${sheen.clipDef}
  </defs>

  ${glassRect({ mode, x: cx, y: cy, w: cw, h: ch, rx, filterId: `conn-${item.slug}-${mode}`, pill: true })}
  ${sheen.markup}

  ${renderBrandIcon(item.icon, mode, startX, iconY, iconSize)}
  <text x="${textX}" y="${midY + 4.2}" fill="${t.textPrimary}" font-family="${FONT_SANS}" font-size="12.2" font-weight="500" letter-spacing="-0.005em">${esc(item.label)}</text>
</svg>
`;
}

// ---------------------------------------------------------------------------
// Clean Old Unused SVGs & Generate New Suite
// ---------------------------------------------------------------------------

if (fs.existsSync(ASSETS_DIR)) {
  for (const file of fs.readdirSync(ASSETS_DIR)) {
    if (file.endsWith('.svg')) {
      fs.unlinkSync(path.join(ASSETS_DIR, file));
    }
  }
}

const CERTS = [
  {
    slug: 'az104',
    icon: 'azure',
    code: 'AZ-104',
    shortTitle: 'Azure Administrator',
    fullTitle: 'Microsoft Certified: Azure Administrator Associate',
    delay: 1.5,
  },
  {
    slug: 'az900',
    icon: 'azure',
    code: 'AZ-900',
    shortTitle: 'Azure Fundamentals',
    fullTitle: 'Microsoft Certified: Azure Fundamentals',
    delay: 1.85,
  },
  {
    slug: 'aws-saa',
    icon: 'aws',
    code: 'AWS SAA',
    shortTitle: 'Solutions Architect',
    fullTitle: 'AWS Certified Solutions Architect – Associate',
    delay: 2.2,
  },
  {
    slug: 'aws-ccp',
    icon: 'aws',
    code: 'AWS CCP',
    shortTitle: 'Cloud Practitioner',
    fullTitle: 'AWS Certified Cloud Practitioner',
    delay: 2.55,
  },
];

const CONNECTS = [
  { slug: 'linkedin', icon: 'linkedin', label: 'LinkedIn', delay: 2.85 },
  { slug: 'email', icon: 'gmail', label: 'Email', delay: 3.15 },
  { slug: 'leetcode', icon: 'leetcode', label: 'LeetCode', delay: 3.45 },
];

const generated = [];

for (const mode of ['dark', 'light']) {
  generated.push(writeSvg(`header-${mode}.svg`, generateHeader(mode)));
  generated.push(writeSvg(`experience-${mode}.svg`, generateExperience(mode)));
  generated.push(writeSvg(`education-${mode}.svg`, generateEducation(mode)));
  generated.push(writeSvg(`skills-${mode}.svg`, generateSkills(mode)));
  generated.push(writeSvg(`section-certs-${mode}.svg`, generateSectionHeading(mode, 'Certifications')));
  generated.push(writeSvg(`section-socials-${mode}.svg`, generateSectionHeading(mode, 'Socials')));

  for (const cert of CERTS) {
    generated.push(writeSvg(`cert-${cert.slug}-${mode}.svg`, generateCertCard(mode, cert)));
  }
  for (const item of CONNECTS) {
    generated.push(writeSvg(`connect-${item.slug}-${mode}.svg`, generateConnectPill(mode, item)));
  }
}

console.log(`Generated ${generated.length} Newsreader + Public Sans Liquid Glass SVGs in ${ASSETS_DIR}`);
