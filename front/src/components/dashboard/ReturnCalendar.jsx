import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useReturnCalendar } from "../../hooks/useReturnCalendar";
import "./ReturnCalendar.css";
import "./Card.css";

const WEEKDAYS = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"];

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseReturnDate(value) {
  if (!value) return null;
  const match = String(value)
    .slice(0, 10)
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day)
  ) {
    return null;
  }
  return date;
}

function formatLongDate(date) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getRentalImage(rental) {
  return rental.imageUrl ?? rental.photoUrl ?? rental.image ?? "";
}

export default function ReturnCalendar() {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const { rentals, error } = useReturnCalendar(monthKey);
  const monthLabel = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
  }).format(visibleMonth);
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;

  const returnsByDate = useMemo(() => {
    const grouped = new Map();
    rentals.forEach((rental) => {
      const date = parseReturnDate(
        rental.returnDate ?? rental.returnAt ?? rental.endDate,
      );
      if (!date) return;

      const key = toDateKey(date);
      const items = grouped.get(key) ?? [];
      items.push(rental);
      grouped.set(key, items);
    });
    return grouped;
  }, [rentals]);

  const changeMonth = (amount) => {
    setVisibleMonth(new Date(year, month + amount, 1));
  };

  return (
    <article
      className="card return-calendar"
      aria-labelledby="return-calendar-heading"
    >
      <div className="card__header return-calendar__header">
        <div>
          <h2 id="return-calendar-heading" className="card__title">
            Calendrier des retours
          </h2>
          <p className="return-calendar__hint">
            Survolez une date pour voir les objets concernés.
          </p>
        </div>
        <CalendarDays
          className="return-calendar__icon"
          size={19}
          aria-hidden="true"
        />
      </div>

      {error && (
        <p className="return-calendar__hint" role="alert">
          {error.message}
        </p>
      )}

      <div className="return-calendar__month-nav">
        <button
          type="button"
          className="return-calendar__nav-button"
          onClick={() => changeMonth(-1)}
          aria-label="Mois précédent"
        >
          <ChevronLeft size={17} />
        </button>
        <h3 className="return-calendar__month">{monthLabel}</h3>
        <button
          type="button"
          className="return-calendar__nav-button"
          onClick={() => changeMonth(1)}
          aria-label="Mois suivant"
        >
          <ChevronRight size={17} />
        </button>
      </div>

      <div
        className="return-calendar__grid"
        role="grid"
        aria-label={monthLabel}
      >
        {WEEKDAYS.map((weekday) => (
          <span
            key={weekday}
            className="return-calendar__weekday"
            role="columnheader"
          >
            {weekday}
          </span>
        ))}

        {Array.from({ length: totalCells }, (_, index) => {
          const day = index - firstDayOffset + 1;
          if (day < 1 || day > daysInMonth) {
            return (
              <span
                key={`empty-${index}`}
                className="return-calendar__empty-day"
                role="gridcell"
                aria-hidden="true"
              />
            );
          }

          const date = new Date(year, month, day);
          const dateKey = toDateKey(date);
          const dayRentals = returnsByDate.get(dateKey) ?? [];
          const tooltipId = `return-calendar-tooltip-${dateKey}`;
          const tooltipPosition =
            index % 7 >= 4 ? "return-calendar-day__tooltip--right" : "";
          const tooltipVertical =
            Math.floor(index / 7) >= 4
              ? "return-calendar-day__tooltip--above"
              : "";
          const label = formatLongDate(date);
          const rentalNames = dayRentals
            .map((rental) => rental.toolName)
            .filter(Boolean)
            .join(", ");

          return (
            <div
              key={dateKey}
              className={`return-calendar__day-cell ${
                dayRentals.length ? "return-calendar__day-cell--has-return" : ""
              }`}
              role="gridcell"
            >
              <button
                type="button"
                className={`return-calendar-day ${
                  dayRentals.length ? "return-calendar-day--has-return" : ""
                }`}
                aria-label={
                  dayRentals.length
                    ? `${label}, retour prévu : ${rentalNames}`
                    : label
                }
                aria-describedby={dayRentals.length ? tooltipId : undefined}
              >
                <span>{day}</span>
                {dayRentals.length > 0 && (
                  <>
                    <span className="return-calendar-day__marker">
                      {dayRentals.length > 1 ? dayRentals.length : ""}
                    </span>
                    <span
                      className={`return-calendar-day__tooltip ${tooltipPosition} ${tooltipVertical}`}
                      id={tooltipId}
                      role="tooltip"
                    >
                      {dayRentals.map((rental, rentalIndex) => {
                        const imageUrl = getRentalImage(rental);
                        return (
                          <span
                            key={rental.id ?? `${dateKey}-${rentalIndex}`}
                            className={`return-calendar-tooltip-item ${
                              imageUrl
                                ? ""
                                : "return-calendar-tooltip-item--no-image"
                            }`}
                          >
                            {imageUrl && (
                              <img
                                className="return-calendar-tooltip-item__background"
                                src={imageUrl}
                                alt=""
                              />
                            )}
                            <span className="return-calendar-tooltip-item__details">
                              <span className="return-calendar-tooltip-item__name">
                                {rental.toolName ?? "Matériel réservé"}
                              </span>
                              <span className="return-calendar-tooltip-item__owner">
                                {rental.ownerName ?? "Loueur"}
                              </span>
                              <span className="return-calendar-tooltip-item__date">
                                {label}
                              </span>
                            </span>
                          </span>
                        );
                      })}
                    </span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </article>
  );
}
