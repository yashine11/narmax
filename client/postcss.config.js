import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const TV_INSET_SIDES = ['top', 'right', 'bottom', 'left'];

function splitTokens(val) {
  const tokens = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < val.length; i += 1) {
    const ch = val[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ' ' && depth === 0) {
      if (current) tokens.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

const narmaxTvCssCompat = () => ({
  postcssPlugin: 'narmax-tv-css-compat',
  Once(root) {
    root.walkDecls((decl) => {
      // 1. Convert CSS Color Level 4 `rgb(r g b / a)` to universal `rgba(r, g, b, a)` for older Samsung Tizen / Android TV WebViews
      if (decl.value && decl.value.includes('rgb(')) {
        decl.value = decl.value.replace(
          /rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*([0-9.]+%?)\s*\)/g,
          (_, r, g, b, a) => {
            const alpha = a.endsWith('%') ? Number(a.slice(0, -1)) / 100 : a;
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
          }
        );
      }

      // 2. Add top/right/bottom/left fallbacks before inset shorthands for Chromium < 87 Smart TVs
      if (decl.prop === 'inset') {
        const parts = splitTokens(decl.value.trim());
        if (parts.length === 1) {
          for (let i = 0; i < TV_INSET_SIDES.length; i += 1) {
            decl.cloneBefore({ prop: TV_INSET_SIDES[i], value: parts[0] });
          }
        } else if (parts.length === 2) {
          decl.cloneBefore({ prop: 'top', value: parts[0] });
          decl.cloneBefore({ prop: 'bottom', value: parts[0] });
          decl.cloneBefore({ prop: 'right', value: parts[1] });
          decl.cloneBefore({ prop: 'left', value: parts[1] });
        } else if (parts.length === 4) {
          for (let i = 0; i < TV_INSET_SIDES.length; i += 1) {
            decl.cloneBefore({ prop: TV_INSET_SIDES[i], value: parts[i] });
          }
        }
      } else if (decl.prop === 'inset-inline') {
        const parts = splitTokens(decl.value.trim());
        if (parts.length === 1) {
          decl.cloneBefore({ prop: 'left', value: parts[0] });
          decl.cloneBefore({ prop: 'right', value: parts[0] });
        } else if (parts.length === 2) {
          decl.cloneBefore({ prop: 'left', value: parts[0] });
          decl.cloneBefore({ prop: 'right', value: parts[1] });
        }
      } else if (decl.prop === 'inset-block') {
        const parts = splitTokens(decl.value.trim());
        if (parts.length === 1) {
          decl.cloneBefore({ prop: 'top', value: parts[0] });
          decl.cloneBefore({ prop: 'bottom', value: parts[0] });
        } else if (parts.length === 2) {
          decl.cloneBefore({ prop: 'top', value: parts[0] });
          decl.cloneBefore({ prop: 'bottom', value: parts[1] });
        }
      }
    });
  },
});
narmaxTvCssCompat.postcss = true;

export default {
  plugins: [
    tailwindcss(),
    autoprefixer(),
    narmaxTvCssCompat(),
  ],
};
