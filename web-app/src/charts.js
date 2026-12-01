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
