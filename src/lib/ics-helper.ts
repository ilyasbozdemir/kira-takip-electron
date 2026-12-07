import type { Reservation, Venue } from "./rental-store";

export interface SingleICSProps {
  id?: string;
  customer: string;
  venueName: string;
  hallName: string;
  venueAddress?: string;
  venueMapUrl?: string;
  date: string;
  start: string;
  end: string;
  eventType: string;
  phone?: string;
  note?: string;
}

export function generateSingleICS(props: SingleICSProps): string {
  const dtStart = (props.date || "2026-08-29").replace(/-/g, "") + "T" + (props.start || "09:00").replace(":", "") + "00";
  const dtEnd = (props.date || "2026-08-29").replace(/-/g, "") + "T" + (props.end || "17:00").replace(":", "") + "00";
  const uid = props.id || `evt-${Date.now()}`;
  const dtStamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  
  const locationStr = props.venueAddress
    ? `${props.venueName || "Tesis"} (${props.hallName || "Salon"}), ${props.venueAddress}`
    : `${props.venueName || "Tesis"} - ${props.hallName || "Salon"}`;

  const googleMapsUrl = props.venueMapUrl && props.venueMapUrl.startsWith("http")
    ? props.venueMapUrl
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationStr)}`;

  const appleMapsUrl = `https://maps.apple.com/?q=${encodeURIComponent(locationStr)}`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//KİRAKONTROLUYGULAMASI Pro//TR",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "X-WR-CALNAME:VenueKeeper Etkinlik Davetiyesi",
    "BEGIN:VEVENT",
    `UID:${uid}@venuekeeper.pro`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${props.eventType || "Salon Tahsisi"}: ${props.customer}`,
    `LOCATION:${locationStr}`,
    `DESCRIPTION:Sayın ${props.customer}\\, ${props.venueName} - ${props.hallName} tesislerimizde gerçekleştirilecek ${props.eventType} etkinliğiniz takvime eklenmiştir.\\n\\n📍 Google Maps Yol Tarifi: ${googleMapsUrl}\\n🍏 Apple Maps (iPhone): ${appleMapsUrl}`,
    `URL:${googleMapsUrl}`,
    "STATUS:CONFIRMED",
    "SEQUENCE:0",
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${props.eventType} etkinliğinize 2 saat kaldı!`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
}

function escapeICSText(text: string): string {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function formatICSDateTime(date: string, time: string, fallbackTime: string): string {
  const cleanDate = (date || "2026-01-01").replace(/-/g, "");
  const cleanTime = (time || fallbackTime).replace(/:/g, "").padEnd(4, "0").slice(0, 4);
  return `${cleanDate}T${cleanTime}00`;
}

export function generateBulkICS(
  reservations: Reservation[],
  venues: Venue[],
  options?: { calendarName?: string }
): string {
  const calName = options?.calendarName || "VenueKeeper Takvim Kayıtları";
  const dtStamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

  const activeReservations = reservations.filter((r) => r.status !== "cancelled");

  const events = activeReservations.map((r) => {
    const venue = venues.find((v) => v.id === r.venueId);
    const hall = venue?.halls.find((h) => h.id === r.hallId);
    const venueName = venue?.name || "Tesis";
    const hallName = hall?.name || "Salon";
    const locationStr = venue?.address
      ? `${venueName} (${hallName}), ${venue.address}`
      : `${venueName} - ${hallName}`;

    const googleMapsUrl =
      venue?.mapUrl && venue.mapUrl.startsWith("http")
        ? venue.mapUrl
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationStr)}`;

    const dtStart = formatICSDateTime(r.date, r.start, "09:00");
    const dtEnd = formatICSDateTime(r.date, r.end, "17:00");
    const statusLabel = r.status === "option" ? "Opsiyonlu" : "Kesinleşti";
    const icsStatus = r.status === "option" ? "TENTATIVE" : "CONFIRMED";

    const descParts = [
      `Müşteri: ${r.customer}`,
      `Etkinlik Türü: ${r.eventType || "Genel Etkinlik"}`,
      `Mekan / Salon: ${venueName} - ${hallName}`,
      `Durum: ${statusLabel}`,
      r.phone ? `Telefon: ${r.phone}` : "",
      r.decisionInfo ? `Karar Dayanağı: ${r.decisionInfo}` : "",
      r.note ? `Not: ${r.note}` : "",
      `Google Maps: ${googleMapsUrl}`,
    ].filter(Boolean);

    return [
      "BEGIN:VEVENT",
      `UID:${r.id || `evt-${Date.now()}`}@venuekeeper.pro`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeICSText(`${r.eventType || "Salon Tahsisi"}: ${r.customer}`)}`,
      `LOCATION:${escapeICSText(locationStr)}`,
      `DESCRIPTION:${escapeICSText(descParts.join("\n"))}`,
      `URL:${googleMapsUrl}`,
      `STATUS:${icsStatus}`,
      "SEQUENCE:0",
      "BEGIN:VALARM",
      "TRIGGER:-PT2H",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeICSText(`${r.eventType || "Etkinlik"} (${r.customer}) 2 saat sonra başlayacak.`)}`,
      "END:VALARM",
      "END:VEVENT",
    ].join("\r\n");
  });

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//KİRAKONTROLUYGULAMASI Pro//TR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeICSText(calName)}`,
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadICSFile(icsContent: string, filename: string): void {
  const blob = new Blob([icsContent], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".ics") ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
