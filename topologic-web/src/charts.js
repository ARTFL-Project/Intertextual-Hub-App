import {
    BarController,
    BarElement,
    CategoryScale,
    Chart,
    Filler,
    LinearScale,
    LineController,
    LineElement,
    PointElement,
    Tooltip,
} from "chart.js";

const barValues = {
    id: "barValues",
    afterDatasetsDraw(chart, args, options) {
        if (!options.display) return;
        const { ctx } = chart;
        ctx.save();
        ctx.font = "600 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        chart.getDatasetMeta(0).data.forEach((bar, index) => {
            const text = String(chart.data.datasets[0].data[index]);
            const height = bar.base - bar.y;
            if (height < 18 || ctx.measureText(text).width > bar.width - 4) return;
            ctx.fillText(text, bar.x, bar.y + height / 2);
        });
        ctx.restore();
    },
};

Chart.register(BarController, BarElement, CategoryScale, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip, barValues);

export const chartReduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const seriesStyles = [
    { color: "#1f5aa6", dash: [] },
    { color: "#2e7d32", dash: [6, 3] },
    { color: "#546e7a", dash: [2, 2] },
    { color: "#ad1457", dash: [8, 3, 2, 3] },
    { color: "#a14f00", dash: [12, 4] },
];

function hslToRgb(h, s, l) {
    s /= 100;
    l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}

function contrastOnWhite([r, g, b]) {
    const channel = (c) => {
        const v = c / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const luminance = 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    return 1.05 / (luminance + 0.05);
}

export function topicColors(count, minimumContrast = 3) {
    return Array.from({ length: count }, (_, i) => {
        const hue = (i * 137.508) % 360;
        let lightness = 50;
        let rgb = hslToRgb(hue, 90, lightness);
        while (contrastOnWhite(rgb) < minimumContrast && lightness > 10) {
            lightness -= 2;
            rgb = hslToRgb(hue, 90, lightness);
        }
        return `rgb(${rgb.join(", ")})`;
    });
}
