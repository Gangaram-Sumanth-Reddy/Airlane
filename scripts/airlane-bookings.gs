/**
 * Airlane booking sheet.
 *
 * Deploy as a Web app: Execute as Me, Who has access: Anyone.
 * Apps Script web apps are public URLs. This script rejects requests whose
 * secret does not match the script property AIRLANE_BOOKING_SHARED_SECRET.
 * Set that property and SPREADSHEET_ID in Project Settings → Script properties.
 * Run setupBookingsSheet once, then deploy a new version after every change.
 */
function json(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function setupBookingsSheet() {
  var spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  var sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName("Bookings");
  if (!sheet) sheet = SpreadsheetApp.openById(spreadsheetId).insertSheet("Bookings");
  var headers = [
    "Booking reference",
    "Submission timestamp",
    "Customer name",
    "Mobile",
    "WhatsApp",
    "Email",
    "Trip type",
    "Pickup",
    "Drop",
    "Date",
    "Time",
    "Flight number",
    "Adults",
    "Children",
    "Passengers",
    "Bags",
    "Large luggage",
    "Vehicle",
    "Special requests",
    "Status",
    "Confirmed fare",
    "Assigned driver",
    "Assigned vehicle",
    "Idempotency key",
  ];
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.setFrozenRows(1);
}

function doPost(e) {
  try {
    var props = PropertiesService.getScriptProperties();
    var expected = props.getProperty("AIRLANE_BOOKING_SHARED_SECRET");
    var spreadsheetId = props.getProperty("SPREADSHEET_ID");
    if (!expected || !spreadsheetId) return json({ ok: false, error: "not_configured" });

    var body = JSON.parse(e.postData && e.postData.contents ? e.postData.contents : "{}");
    if (!body || body.secret !== expected || body.kind !== "booking" || !body.booking || !body.idempotencyKey) {
      return json({ ok: false, error: "unauthorized" });
    }

    var booking = body.booking;
    var required = ["id", "createdAt", "fullName", "mobile", "tripType", "pickup", "dropoff", "travelDate", "pickupTime", "vehicleName", "status"];
    for (var i = 0; i < required.length; i += 1) {
      if (booking[required[i]] === undefined || booking[required[i]] === null || String(booking[required[i]]).length === 0) {
        return json({ ok: false, error: "invalid" });
      }
    }

    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName("Bookings");
      if (!sheet) return json({ ok: false, error: "sheet_missing" });
      var last = sheet.getLastRow();
      if (last >= 2) {
        var keys = sheet.getRange(2, 24, last - 1, 1).getValues();
        for (var keyIndex = 0; keyIndex < keys.length; keyIndex += 1) {
          if (String(keys[keyIndex][0]) === String(body.idempotencyKey)) {
            return json({ ok: true, created: false, id: String(sheet.getRange(keyIndex + 2, 1).getValue()) });
          }
        }
        var ids = sheet.getRange(2, 1, last - 1, 1).getValues();
        for (var idIndex = 0; idIndex < ids.length; idIndex += 1) {
          if (String(ids[idIndex][0]) === String(booking.id)) return json({ ok: false, error: "reference_collision" });
        }
      }

      sheet.appendRow([
        booking.id,
        booking.createdAt,
        booking.fullName,
        booking.mobile,
        booking.whatsapp || "",
        booking.email || "",
        booking.tripType,
        booking.pickup,
        booking.dropoff,
        booking.travelDate,
        booking.pickupTime,
        booking.flightNumber || "",
        booking.adults,
        booking.children,
        booking.passengers,
        booking.luggage,
        booking.oversizedLuggage ? "Yes" : "No",
        booking.vehicleName,
        booking.specialRequests || "",
        booking.status,
        booking.confirmedFare || "",
        booking.driverName || "",
        booking.vehicleRegistration || "",
        body.idempotencyKey,
      ]);
      return json({ ok: true, created: true, id: booking.id });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return json({ ok: false, error: "save_failed" });
  }
}
