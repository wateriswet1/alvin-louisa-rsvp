/**
 * Alvin & Louisa — Wedding RSVP Google Apps Script
 *
 * Connects the RSVP website directly to your "Alvin & Louisa Wedding Checklist"
 * Google Sheet:
 *   1. Logs every submission in an "RSVP Responses" tab (created automatically).
 *   2. Finds matching guest(s) in the "Guestlist" tab across Louisa / Alvin / Friends,
 *      ticks their RSVP checkbox (TRUE) if attending, and appends remarks / dietary
 *      restrictions into the Remarks column without overwriting existing labels (e.g. VIP).
 *
 * Column map in "Guestlist" (1-based column numbers):
 *   - Louisa:  Name = C (3),  Remarks = D (4),  Save the Date = E (5),  Invite Sent = F (6),  RSVP = G (7)
 *   - Alvin:   Name = J (10), Remarks = K (11), Save the Date = L (12), Invite Sent = M (13), RSVP = N (14)
 *   - Friends: Name = Q (17), Remarks = R (18), Save the Date = S (19), Invite Sent = T (20), RSVP = U (21)
 */

var GUESTLIST_TAB = "Guestlist";
var RESPONSES_TAB = "RSVP Responses";

var SECTIONS = {
  Louisa:  { nameCol: 3,  remarksCol: 4,  rsvpCol: 7  },
  Alvin:   { nameCol: 10, remarksCol: 11, rsvpCol: 14 },
  Friends: { nameCol: 17, remarksCol: 18, rsvpCol: 21 }
};

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var data = JSON.parse(raw);

    var firstName = String(data.firstName || "").trim();
    var secondName = String(data.secondName || "").trim();
    var name = String(data.name || [firstName, secondName].filter(Boolean).join(" ")).trim();
    var attending = String(data.attending || "").toLowerCase() === "yes";
    var guestCount = Number(data.guestCount || (attending ? 1 : 0));
    var additionalGuests = String(data.additionalGuests || "").trim();
    var remarks = String(data.remarks || "").trim();

    if (!name) {
      return jsonResponse({ ok: false, error: "Guest name is required." });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. Update matching rows in Guestlist
    var matchedNames = syncToGuestlist_(ss, {
      firstName: firstName,
      secondName: secondName,
      name: name,
      attending: attending,
      additionalGuests: additionalGuests,
      remarks: remarks
    });

    // 2. Append full record to RSVP Responses log tab
    logResponse_(ss, {
      timestamp: new Date(),
      firstName: firstName || name,
      secondName: secondName,
      attending: attending ? "Yes" : "No",
      guestCount: attending ? guestCount : 0,
      additionalGuests: additionalGuests,
      remarks: remarks,
      matched: matchedNames.length ? matchedNames.join(", ") : "Unmatched — check manually"
    });

    return jsonResponse({
      ok: true,
      matched: matchedNames
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function doGet() {
  return jsonResponse({
    ok: true,
    service: "Alvin & Louisa Wedding RSVP endpoint"
  });
}

/**
 * Searches Guestlist across all three lists for the primary guest (matching full
 * name or first name) and any accompanying guests, updates their RSVP checkbox,
 * and appends remarks / dietary restrictions.
 */
function syncToGuestlist_(ss, payload) {
  var sheet = ss.getSheetByName(GUESTLIST_TAB);
  if (!sheet) return [];

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  var numRows = lastRow - 1;
  var sectionKeys = Object.keys(SECTIONS);

  // Build remark note to append
  var noteParts = [];
  if (!payload.attending) {
    noteParts.push("Declined");
  }
  if (payload.remarks) {
    noteParts.push(payload.remarks);
  }
  var remarkAddition = noteParts.join(" · ");

  var matched = [];

  // Primary guest: try full name first, then fall back to first name alone
  var primaryFound = findGuestRow_(sheet, numRows, sectionKeys, normalize_(payload.name));
  if (!primaryFound && payload.firstName && normalize_(payload.firstName) !== normalize_(payload.name)) {
    primaryFound = findGuestRow_(sheet, numRows, sectionKeys, normalize_(payload.firstName));
  }
  if (primaryFound) {
    applyGuestUpdate_(sheet, primaryFound, payload.attending, remarkAddition);
    matched.push(primaryFound.sheetName + " (" + primaryFound.sectionKey + " row " + primaryFound.row + ")");
  }

  // Accompanying guests
  if (payload.additionalGuests) {
    payload.additionalGuests
      .split(/[,;&\n]+|\band\b/i)
      .map(function (s) { return s.trim(); })
      .filter(Boolean)
      .forEach(function (extra) {
        var found = findGuestRow_(sheet, numRows, sectionKeys, normalize_(extra));
        if (found) {
          applyGuestUpdate_(sheet, found, payload.attending, !payload.attending ? "Declined" : "");
          matched.push(found.sheetName + " (" + found.sectionKey + " row " + found.row + ")");
        }
      });
  }

  return matched;
}

function applyGuestUpdate_(sheet, found, attending, noteToAdd) {
  sheet.getRange(found.row, found.section.rsvpCol).setValue(attending);
  if (noteToAdd) {
    var remarkCell = sheet.getRange(found.row, found.section.remarksCol);
    var existing = String(remarkCell.getValue() || "").trim();
    if (!existing) {
      remarkCell.setValue(noteToAdd);
    } else if (existing.toLowerCase().indexOf(noteToAdd.toLowerCase()) === -1) {
      remarkCell.setValue(existing + " · " + noteToAdd);
    }
  }
}

function findGuestRow_(sheet, numRows, orderedKeys, normTarget) {
  if (!normTarget) return null;

  // Pass 1: exact normalized match
  for (var i = 0; i < orderedKeys.length; i++) {
    var key = orderedKeys[i];
    var sec = SECTIONS[key];
    var vals = sheet.getRange(2, sec.nameCol, numRows, 1).getValues();
    for (var r = 0; r < vals.length; r++) {
      var cellName = String(vals[r][0] || "").trim();
      if (cellName && normalize_(cellName) === normTarget) {
        return { row: r + 2, section: sec, sectionKey: key, sheetName: cellName };
      }
    }
  }

  // Pass 2: clean substring match (for names like "Uncle Danny (US)" when guest types "Uncle Danny")
  if (normTarget.length >= 4) {
    for (var j = 0; j < orderedKeys.length; j++) {
      var key2 = orderedKeys[j];
      var sec2 = SECTIONS[key2];
      var vals2 = sheet.getRange(2, sec2.nameCol, numRows, 1).getValues();
      for (var r2 = 0; r2 < vals2.length; r2++) {
        var cellName2 = String(vals2[r2][0] || "").trim();
        var normCell = normalize_(cellName2);
        if (normCell && normCell.length >= 4 && (normCell.indexOf(normTarget) !== -1 || normTarget.indexOf(normCell) !== -1)) {
          return { row: r2 + 2, section: sec2, sectionKey: key2, sheetName: cellName2 };
        }
      }
    }
  }

  return null;
}

function logResponse_(ss, row) {
  var sheet = ss.getSheetByName(RESPONSES_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(RESPONSES_TAB);
    sheet.appendRow([
      "Timestamp",
      "First Name",
      "Second Name",
      "Attending",
      "Guest Count",
      "Accompanying Guests",
      "Remarks / Dietary Restrictions",
      "Guestlist Match"
    ]);
    sheet.getRange(1, 1, 1, 8).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }

  sheet.appendRow([
    row.timestamp,
    row.firstName,
    row.secondName,
    row.attending,
    row.guestCount,
    row.additionalGuests,
    row.remarks,
    row.matched
  ]);
}

function normalize_(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
