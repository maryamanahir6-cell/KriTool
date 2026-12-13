import { useMemo, useState } from "react";
import "./RentalsChart.css";

const FALLBACK_DATA = [
  { month: "Jan", primary: 15, secondary: 495 },
  { month: "Fév", primary: 185, secondary: 230 },
  { month: "Mar", primary: 120, secondary: 215 },
  { month: "Avr", primary: 285, secondary: 170 },
  { month: "Mai", primary: 315, secondary: 185 },
  { month: "Jun", primary: 470, secondary: 235 },
  { month: "Jul", primary: 380, secondary: 205 },
  { month: "Aoû", primary: 390, secondary: 220 },
  { month: "Sep", primary: 230, secondary: 65 },
  { month: "Oct", primary: 345, secondary: 145 },
  { month: "Nov", primary: 400, secondary: 65 },
  { month: "Déc", primary: 430, secondary: 110 },
];

const Y_TICKS = [0, 100, 200, 300, 400, 500];

function normalizeSeries(rawData) {
  if (!Array.isArray(rawData) || rawData.length === 0) {
    return FALLBACK_DATA;
  }

  return rawData.map((item, idx) => {
    const label =
      item.month ??
      item.label ??
      item.name ??
      FALLBACK_DATA[idx]?.month ??
      `M${idx + 1}`;

    const numericValues = Object.entries(item)
      .filter(([key, val]) => key !== "id" && typeof val === "number")
      .map(([, val]) => val);

    const primary =
      item.rentals ??
      item.locations ??
      item.current ??
      numericValues[0] ??
      FALLBACK_DATA[idx]?.primary ??
      0;

    const secondary =
      item.requests ??
      item.demandes ??
      item.previous ??
      numericValues[1] ??
      FALLBACK_DATA[idx]?.secondary ??
      0;

    return { month: label, primary, secondary };
  });
}

function buildSmoothPath(points) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  return path;
}

export default function RentalsChart({
  title = "Aperçu des locations",
  monthlyData = [],
  primaryLabel = "Locations confirmées",
  secondaryLabel = "Demandes reçues",
}) {
  const [activeIndex, setActiveIndex] = useState(null);

  const svgWidth = 680;
  const svgHeight = 230;
  const padLeft = 38;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 30;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;
  const maxValue = 500;

  const chart = useMemo(() => {
    const series = normalizeSeries(monthlyData);
    const stepX = series.length > 1 ? plotWidth / (series.length - 1) : 0;

    const getY = (val) => {
      const clamped = Math.min(maxValue, Math.max(0, val));
      return padTop + plotHeight - (clamped / maxValue) * plotHeight;
    };

    const points = series.map((item, index) => {
      const x = padLeft + index * stepX;
      return {
        ...item,
        x,
        yPrimary: getY(item.primary),
        ySecondary: getY(item.secondary),
      };
    });

    const primaryCoords = points.map((p) => ({ x: p.x, y: p.yPrimary }));
    const secondaryCoords = points.map((p) => ({ x: p.x, y: p.ySecondary }));

    const primaryLine = buildSmoothPath(primaryCoords);
    const secondaryLine = buildSmoothPath(secondaryCoords);

    const baselineY = padTop + plotHeight;
    const firstX = points[0]?.x ?? padLeft;
    const lastX = points[points.length - 1]?.x ?? padLeft;

    const primaryArea = `${primaryLine} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`;
    const secondaryArea = `${secondaryLine} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`;

    return {
      points,
      primaryLine,
      secondaryLine,
      primaryArea,
      secondaryArea,
      stepX,
      baselineY,
    };
  }, [monthlyData, plotWidth, plotHeight]);

  const activePoint = activeIndex !== null ? chart.points[activeIndex] : null;

  return (
    <article
      className="rentals-chart-card"
      aria-labelledby="rentals-chart-heading"
    >
      <div className="rentals-chart__header">
        <h2 id="rentals-chart-heading" className="rentals-chart__title">
          {title}
        </h2>

        <div className="rentals-chart__legend">
          <span className="rentals-chart__legend-item">
            <span className="rentals-chart__legend-dot rentals-chart__legend-dot--blue" />
            {primaryLabel}
          </span>
          <span className="rentals-chart__legend-item">
            <span className="rentals-chart__legend-dot rentals-chart__legend-dot--orange" />
            {secondaryLabel}
          </span>
        </div>
      </div>

      <div
        className="rentals-chart__container"
        onMouseLeave={() => setActiveIndex(null)}
      >
        {activePoint && (
          <div className="rentals-chart__tooltip" role="status">
            <p className="rentals-chart__tooltip-title">{activePoint.month}</p>
            <div className="rentals-chart__tooltip-row">
              <span>{primaryLabel} :</span>
              <strong>{activePoint.primary}</strong>
            </div>
            <div className="rentals-chart__tooltip-row">
              <span>{secondaryLabel} :</span>
              <strong>{activePoint.secondary}</strong>
            </div>
          </div>
        )}

        <svg
          className="rentals-chart__svg"
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          role="img"
          aria-label="Graphique linéaire comparant les locations et demandes de janvier à décembre"
        >
          <defs>
            <linearGradient id="kritoolBlueArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="kritoolOrangeArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f97316" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Grille horizontale et graduation Y */}
          {Y_TICKS.map((tick) => {
            const y = padTop + plotHeight - (tick / maxValue) * plotHeight;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  className="rentals-chart__grid-line"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="rentals-chart__axis-label"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Remplissages dégradés */}
          <path d={chart.primaryArea} fill="url(#kritoolBlueArea)" />
          <path d={chart.secondaryArea} fill="url(#kritoolOrangeArea)" />

          {/* Courbes principales */}
          <path
            d={chart.primaryLine}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d={chart.secondaryLine}
            fill="none"
            stroke="#f97316"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Repère actif au survol ou focus clavier */}
          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={chart.baselineY}
                stroke="#94a3b8"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.yPrimary}
                r="5"
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="2"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.ySecondary}
                r="5"
                fill="#f97316"
                stroke="#ffffff"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Labels X et zones interactives */}
          {chart.points.map((point, index) => {
            const hitWidth = Math.max(chart.stepX, 24);
            return (
              <g key={point.month}>
                <text
                  x={point.x}
                  y={svgHeight - 8}
                  textAnchor="middle"
                  className={`rentals-chart__axis-label ${
                    activeIndex === index
                      ? "rentals-chart__axis-label--active"
                      : ""
                  }`}
                >
                  {point.month}
                </text>

                <rect
                  x={point.x - hitWidth / 2}
                  y={padTop}
                  width={hitWidth}
                  height={plotHeight + 24}
                  className="rentals-chart__hover-zone"
                  tabIndex={0}
                  aria-label={`${point.month} : ${point.primary} locations, ${point.secondary} demandes`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onFocus={() => setActiveIndex(index)}
                  onBlur={() => setActiveIndex(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </article>
  );
}
