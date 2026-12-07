export interface TourCalendarDetails {
  bookingId: string;
  tourTitle: string;
  bookingDate: string | Date;
  bookingTime?: string | null;
  durationHours?: number | null;
  location?: string | null;
  meetingPoint?: string | null;
  guideName?: string | null;
}

/**
 * Parses a booking date + optional time string (e.g. "09:00 AM", "14:30") into UTC start/end Date objects.
 */
function parseTourStartEnd(
  bookingDate: string | Date,
  bookingTime?: string | null,
  durationHours?: number | null
): { start: Date; end: Date } {
  const base = new Date(bookingDate);
  const start = Number.isNaN(base.getTime()) ? new Date() : new Date(base);

  if (bookingTime) {
    const match = bookingTime.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
    if (match) {
      let hours = parseInt(match[1], 10);
      const mins = parseInt(match[2], 10);
      const meridiem = match[3]?.toUpperCase();
      if (meridiem === "PM" && hours < 12) hours += 12;
      if (meridiem === "AM" && hours === 12) hours = 0;
      start.setUTCHours(hours, mins, 0, 0);
    } else {
      start.setUTCHours(9, 0, 0, 0);
    }
  } else {
    start.setUTCHours(9, 0, 0, 0);
  }

  const hoursCount = Math.max(1, Number(durationHours) || 4);
  const end = new Date(start.getTime() + hoursCount * 60 * 60 * 1000);
  return { start, end };
}

function toGoogleCalendarTimestamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

/**
 * Generates a direct "Add to Google Calendar" URL pre-filled with the confirmed tour details.
 */
export function buildGoogleCalendarUrl(details: TourCalendarDetails): string {
  const { start, end } = parseTourStartEnd(
    details.bookingDate,
    details.bookingTime,
    details.durationHours
  );
  const dates = `${toGoogleCalendarTimestamp(start)}/${toGoogleCalendarTimestamp(end)}`;
  const loc = details.meetingPoint || details.location || "GuideBloc Meeting Point";
  const descriptionLines = [
    `Confirmed GuideBloc Tour: ${details.tourTitle}`,
    `Booking ID: ${details.bookingId}`,
    details.guideName ? `Local Guide: ${details.guideName}` : null,
    details.meetingPoint ? `Meeting Point: ${details.meetingPoint}` : null,
    `Manage Booking & Live Map: https://www.guidebloc.com/dashboard/meeting-point/${details.bookingId}`,
  ].filter(Boolean);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `GuideBloc Tour: ${details.tourTitle}`,
    dates,
    details: descriptionLines.join("\n"),
    location: loc,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/**
 * Generates an RFC 5545 .ics calendar invite buffer for email attachment.
 */
export function buildTourIcsBuffer(details: TourCalendarDetails): Buffer {
  const { start, end } = parseTourStartEnd(
    details.bookingDate,
    details.bookingTime,
    details.durationHours
  );
  const loc = details.meetingPoint || details.location || "GuideBloc Meeting Point";
  const desc = [
    `Confirmed GuideBloc Tour: ${details.tourTitle}`,
    `Booking ID: ${details.bookingId}`,
    details.guideName ? `Local Guide: ${details.guideName}` : null,
    `Meeting Point: https://www.guidebloc.com/dashboard/meeting-point/${details.bookingId}`,
  ]
    .filter(Boolean)
    .join("\\n");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GuideBloc//Tour Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:guidebloc-${details.bookingId}@guidebloc.com`,
    `DTSTAMP:${toGoogleCalendarTimestamp(new Date())}`,
    `DTSTART:${toGoogleCalendarTimestamp(start)}`,
    `DTEND:${toGoogleCalendarTimestamp(end)}`,
    `SUMMARY:${escapeIcsText(`GuideBloc Tour: ${details.tourTitle}`)}`,
    `DESCRIPTION:${desc}`,
    `LOCATION:${escapeIcsText(loc)}`,
    `URL:https://www.guidebloc.com/dashboard/meeting-point/${details.bookingId}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return Buffer.from(ics, "utf-8");
}
