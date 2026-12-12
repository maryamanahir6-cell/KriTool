import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { asset } from "../../catalogue";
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
  const imageUrl = rental.imageUrl || rental.photoUrl;
  if (imageUrl) {
    try {
      const url = new URL(imageUrl, window.location.origin);
      if (
        url.pathname.startsWith("/storage/")
        && ["localhost", "127.0.0.1"].includes(url.hostname)
      ) {
        return `${url.pathname}${url.search}${url.hash}`;
      }
      if (url.origin !== window.location.origin) {
        return imageUrl;
      }
      return `${url.pathname}${url.search}${url.hash}`;
    } catch {
      return imageUrl;
    }
  }
  if (!rental.image) return "";
  return String(rental.image).includes("/")
    ? rental.image
    : asset(rental.image);
}

export default function ReturnCalendar({ rentals = [] }) {
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [activeRentalIndex, setActiveRentalIndex] = useState(0);
  const swipeStartX = useRef(null);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedDateKey(null);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const monthLabel = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
  }).format(visibleMonth);
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;
  const weekCount = totalCells / 7;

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
    setSelectedDateKey(null);
    setActiveRentalIndex(0);
  };

  const changeRental = (amount, count) => {
    setActiveRentalIndex(
      (current) => (current + amount + count) % count,
    );
  };

  const handleSwipeEnd = (event, count) => {
    if (swipeStartX.current === null) return;

    const distance = event.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(distance) < 40) return;

    changeRental(distance < 0 ? 1 : -1, count);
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
            Sélectionnez une date, puis faites glisser la photo pour parcourir
            les retours.
          </p>
        </div>
        <CalendarDays
          className="return-calendar__icon"
          size={19}
          aria-hidden="true"
        />
      </div>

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
        aria-colcount={7}
        aria-rowcount={weekCount + 1}
      >
        <div className="return-calendar__row" role="row">
          {WEEKDAYS.map((weekday) => (
            <span
              key={weekday}
              className="return-calendar__weekday"
              role="columnheader"
            >
              {weekday}
            </span>
          ))}
        </div>

        {Array.from({ length: weekCount }, (_, weekIndex) => (
          <div
            key={`week-${year}-${month}-${weekIndex}`}
            className="return-calendar__row"
            role="row"
          >
            {Array.from({ length: 7 }, (_, dayOfWeek) => {
              const index = weekIndex * 7 + dayOfWeek;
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
              const currentRental =
                dayRentals[
                  Math.min(activeRentalIndex, Math.max(dayRentals.length - 1, 0))
                ];
              const imageUrl = currentRental
                ? getRentalImage(currentRental)
                : "";
              const isSelected = selectedDateKey === dateKey;

              return (
                <div
                  key={dateKey}
                  className={`return-calendar__day-cell ${
                    dayRentals.length
                      ? "return-calendar__day-cell--has-return"
                      : ""
                  } ${isSelected ? "return-calendar__day-cell--selected" : ""}`}
                  role="gridcell"
                  onMouseEnter={() => {
                    setActiveRentalIndex(0);
                    if (selectedDateKey !== dateKey) setSelectedDateKey(null);
                  }}
                >
                  <button
                    type="button"
                    className={`return-calendar-day ${
                      dayRentals.length ? "return-calendar-day--has-return" : ""
                    }`}
                    aria-label={
                      dayRentals.length
                        ? `${label}, ${dayRentals.length} retour${dayRentals.length > 1 ? "s" : ""} prévu${dayRentals.length > 1 ? "s" : ""} : ${rentalNames}`
                        : label
                    }
                    aria-expanded={dayRentals.length ? isSelected : undefined}
                    aria-controls={dayRentals.length ? tooltipId : undefined}
                    onFocus={() => {
                      if (!dayRentals.length) return;
                      setSelectedDateKey(dateKey);
                      setActiveRentalIndex(0);
                    }}
                    onClick={() => {
                      if (!dayRentals.length) return;
                      setSelectedDateKey(dateKey);
                      setActiveRentalIndex(0);
                    }}
                  >
                    <span>{day}</span>
                    {dayRentals.length > 0 && (
                      <span className="return-calendar-day__marker">
                        {dayRentals.length}
                      </span>
                    )}
                  </button>

                  {currentRental && (
                    <div
                      className={`return-calendar-day__tooltip ${tooltipPosition} ${tooltipVertical}`}
                      id={tooltipId}
                      role="group"
                      aria-label={`${dayRentals.length} retour${dayRentals.length > 1 ? "s" : ""} prévu${dayRentals.length > 1 ? "s" : ""} le ${label}`}
                    >
                      <div
                        className={`return-calendar-tooltip-item ${
                          imageUrl
                            ? ""
                            : "return-calendar-tooltip-item--no-image"
                        }`}
                        onPointerDown={(event) => {
                          if (event.target.closest("button")) return;
                          swipeStartX.current = event.clientX;
                        }}
                        onPointerUp={(event) =>
                          handleSwipeEnd(event, dayRentals.length)
                        }
                        onPointerCancel={() => {
                          swipeStartX.current = null;
                        }}
                      >
                        {imageUrl && (
                          <img
                            className="return-calendar-tooltip-item__background"
                            src={imageUrl}
                            alt=""
                            onError={(event) => {
                              const target = event.currentTarget;
                              target.style.display = "none";
                            }}
                          />
                        )}

                        {dayRentals.length > 1 && (
                          <>
                            <button
                              type="button"
                              className="return-calendar-tooltip-item__nav return-calendar-tooltip-item__nav--previous"
                              aria-label="Retour précédent"
                              onClick={() =>
                                changeRental(-1, dayRentals.length)
                              }
                            >
                              <ChevronLeft size={15} aria-hidden="true" />
                            </button>
                            <span
                              className="return-calendar-tooltip-item__count"
                              aria-live="polite"
                            >
                              {Math.min(
                                activeRentalIndex,
                                dayRentals.length - 1,
                              ) + 1}{" "}
                              / {dayRentals.length}
                            </span>
                            <button
                              type="button"
                              className="return-calendar-tooltip-item__nav return-calendar-tooltip-item__nav--next"
                              aria-label="Retour suivant"
                              onClick={() =>
                                changeRental(1, dayRentals.length)
                              }
                            >
                              <ChevronRight size={15} aria-hidden="true" />
                            </button>
                          </>
                        )}

                        <span className="return-calendar-tooltip-item__details">
                          <span className="return-calendar-tooltip-item__name">
                            {currentRental.toolName ?? "Matériel réservé"}
                          </span>
                          <span className="return-calendar-tooltip-item__owner">
                            {currentRental.ownerName ?? "Loueur"}
                          </span>
                          <span className="return-calendar-tooltip-item__date">
                            {label}
                            {currentRental.returnTime
                              ? ` · ${currentRental.returnTime}`
                              : ""}
                          </span>
                        </span>
                        <button
                          type="button"
                          className="return-calendar-tooltip-item__nav return-calendar-tooltip-item__nav--next"
                          aria-label="Retour suivant"
                          onClick={() => changeRental(1, dayRentals.length)}
                        >
                          <ChevronRight size={15} aria-hidden="true" />
                        </button>
                      </>
                    )}

                    <span className="return-calendar-tooltip-item__details">
                      <span className="return-calendar-tooltip-item__name">
                        {currentRental.toolName ?? "Matériel réservé"}
                      </span>
                      <span className="return-calendar-tooltip-item__owner">
                        {currentRental.ownerName ?? "Loueur"}
                      </span>
                      <span className="return-calendar-tooltip-item__date">
                        {label}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </article>
  );
}
