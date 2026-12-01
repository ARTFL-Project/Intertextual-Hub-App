const minimumContrast = 4.5;

function channel(value) {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]) {
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function parse(color) {
    const hex = /^#([0-9a-f]{6})$/i.exec(color || "");
    if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
    const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(color || "");
    return rgb ? rgb.slice(1, 4).map(Number) : null;
}

export function contrastOnWhite(color) {
    const rgb = parse(color);
    return rgb ? 1.05 / (luminance(rgb) + 0.05) : 0;
}

export function cloudColor(color) {
    if (contrastOnWhite(color) >= minimumContrast) return color;
    const rgb = parse(color);
    if (!rgb) return "rgb(156, 60, 60)";
    let [r, g, b] = rgb;
    for (let i = 0; i < 20 && contrastOnWhite(`rgb(${r},${g},${b})`) < minimumContrast; i += 1) {
        [r, g, b] = [r, g, b].map((c) => Math.round(c * 0.85));
    }
    return `rgb(${r}, ${g}, ${b})`;
}
