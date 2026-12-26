// Pure logic. Plain global functions so Apps Script can run it as-is;
// the footer lets Node tests load the same file.

// The trip's fixed facts. The phone's copy is js/trip.js; tests/trip.test.js
// fails when the two differ. The Sheet's Trip tab has tz, home and currency
// too: they must agree with these (tripMismatch), and editing them never
// changes the app's zone or currencies.
var TRIP_TZ_ = "America/Chicago";
// Chicago is UTC−6 for the whole trip (no clock change from Dec 26 to Jan 1):
// the stamp windows use this fixed offset, as the phone does.
var TRIP_UTC_OFFSET_MS_ = -6 * 3600000;
var TRIP_ZONE_WORD_ = "Chicago time";
var HOME_CURRENCY_ = "CAD";
var TRIP_CURRENCY_ = "USD";
// How each is printed in front of a figure: a trip amount is never a bare $.
var HOME_SIGN_ = "$";
var TRIP_SIGN_ = "US$";
var TRIP_FIRST_DAY_ = "2026-12-26";
var TRIP_LAST_DAY_ = "2027-01-01";
// Where the group lives: the roll call's day before the trip, and the Days
// strip's home clock (js/trip.js HOME_TZ).
var HOME_TZ_ = "America/Toronto";

// The Trip tab ({ key: value }) against the constants above: null when tz,
// home and currency agree (an empty cell agrees), else one sentence saying
// which disagree, for setup's log and load's refusal.
function tripMismatch(trip) {
  var want = { tz: TRIP_TZ_, home: HOME_CURRENCY_, currency: TRIP_CURRENCY_ };
  var wrong = [];
  Object.keys(want).forEach(function (k) {
    var v = trip && trip[k] !== undefined && trip[k] !== null ? String(trip[k]).trim() : "";
    if (v !== "" && v !== want[k]) wrong.push(k + " is " + v + ", not " + want[k]);
  });
  if (!wrong.length) return null;
  return "The Trip tab doesn\u2019t match this app (" + wrong.join("; ") + "). This app\u2019s zone and currencies are fixed in its code: put the Trip tab back as it was.";
}

var TABS = {
  Trip: ["key", "value"],
  People: ["name", "initials", "order", "etransfer", "simplify", "email", "photo"],
  // tz: a day in its own time zone (blank: the trip's); kind: "eve" for the
  // evening before the first day; main (issue 102): the day's main thing, the
  // big line of its row in All days (blank: the app picks). All three typed in
  // the Sheet only: no action writes them.
  Days: ["date", "city", "title", "line_jp", "line_en", "line_colour", "from_jp", "from_en", "to_jp", "to_en", "lat", "lng", "tz", "kind", "main"],
  // planner, tk_planner, moved_from: the plan led by the planner's Plan tab
  // (chi#16). The Chicago Sheet has them already (its own order); only a
  // pull writes them. note_planner (2026-12-24, A2): "yes" while the stop's
  // note is the one the Plan tab's notes column gave it; migrate adds it.
  // hold (2026-12-26): one line on a card on file or a paid cancellation; set
  // through the connector or typed here, never by a pull; migrate adds it.
  Stops: ["id", "date", "time", "title", "detail", "getting_there", "travel_min", "fixed", "place", "sign_jp", "booked", "link", "photo", "note", "deleted_at", "lat", "lng", "tk_ref", "tk_name", "tk_people", "tk_seat", "name_jp", "address_jp", "tk_later", "boards", "tk_how", "tk_manage", "tz", "ride", "planner", "tk_planner", "moved_from", "note_planner", "hold"],
  // address_en, phone (issue 88): the stay as a visitor writes it on a form, and its phone.
  // self_checkin, entry (issue 136): "yes" for a self check-in stay, and how
  // to get in (the door code first). The entry is private: never in History's
  // words, the release check's load or the connector.
  Stays: ["id", "name", "name_jp", "address_jp", "first_night", "last_night", "note", "place", "link", "photo", "deleted_at", "lat", "lng", "tk_ref", "tk_name", "tk_people", "tk_room", "address_en", "phone", "self_checkin", "entry"],
  Expenses: ["id", "day", "title", "amount", "currency", "rate", "paid_by", "split", "split_mode", "split_vals", "note", "kind", "receipt", "added_by", "added_at", "deleted_at", "planner_id"],
  // usd, rate (a payment handed over in the trip's currency, #100) came
  // last, so they sit at the end, where migrate adds them: the dollars handed
  // over (US$, to the cent) and the rate (US$ per C$) they were turned at.
  Settlements: ["id", "from", "to", "cad", "stamped_by", "stamped_at", "seed", "rot", "removed_at", "usd", "rate"],
  Log: ["id", "at", "who", "via", "action", "kind", "ref", "summary", "before", "after", "undoes", "undone_by"],
  Todos: ["id", "item", "book_by", "status", "note", "link", "claimed_by", "ticked_by", "ticked_at", "ticked_item", "planner_written", "planner_was", "gone", "who"],
  StampDefs: ["id", "date", "name_ja", "name_en", "place", "motif", "ink", "shape"],
  Stamps: ["id", "def", "who", "at", "seed", "gone", "here"],
  // The real ticket on a stop: one row per picture (no data), and the
  // pictures' base64 in chunks, one cell each (README, The ticket on a stop).
  // planner_id: the line of the planner's Tickets list a picture came from
  // ("T007:<print>"), set only by an add from the list (auto-add).
  // stay: the stay a picture is on (a booking), set instead of stop.
  // role: "" a ticket (every picture until version 50), "booking" a booking
  // page (confirmation, itinerary, receipt); a stay's pictures are always "".
  // paper: the paper a picture is on (issue #94), set instead of stop or stay.
  Tickets: ["id", "stop", "who", "seat", "page", "mime", "w", "h", "size", "chunks", "by", "at", "gone", "planner_id", "stay", "role", "paper"],
  TicketData: ["ticket", "n", "data"],
  // Papers for the whole trip (issue #94): insurance, an eSIM, a transit pass, a
  // passport copy. Their pictures are Tickets rows with paper set.
  Papers: ["id", "kind", "title", "note", "added_by", "added_at", "deleted_at"],
  // Meals (the meal line on each day's ticket): one row per pick (rank 1 or
  // 2), or one row for a meal that needs no pick (status: included, flight,
  // planned). Typed into the Sheet only and read-only in the app: no action
  // writes it. img, credit: an optional Commons photo of a pick and its credit. why: one line on why it was recommended.
  Meals: ["date", "meal", "rank", "status", "time", "name", "name_jp", "order", "walk", "note", "score", "maps_q", "img", "credit", "why"],
  // Bags (the allowance on a flight's stub): one row per flight, or per flight and
  // person where fares differ (who: a People name; blank = everyone). Typed into
  // the Sheet only and read-only in the app: no action writes it.
  Bags: ["flight", "date", "who", "cabin_kg", "cabin_pcs", "cabin_size", "checked_kg", "checked_pcs", "board", "board_note", "drop_min", "checkin_min", "gate_min", "where", "notes", "checked_on"],
  // Hidden stops (a surprise, 2026-12-25): one row per stop that is a
  // surprise for some people until reveal_at. The Stops row holds the cover;
  // a non-empty value cell here is the real value, laid over it for the
  // people who may see it (hiddenFromRows). The value columns carry the Stops
  // column names. Typed into the Sheet only: no action writes it, and it is
  // not a plan tab (the plan look prints it on its own, lookAtPlan_).
  Hidden: ["stop_id", "hidden_from", "reveal_at", "title", "place", "detail", "getting_there", "travel_min", "note", "lat", "lng", "link", "photo", "tk_ref", "tk_name", "tk_seat", "tk_how", "tk_manage", "hold"],
};

var KINDS = ["food", "transport", "stay", "activity", "shopping"];

// Every column is plain text (so Sheets never turns "1/2" into a date or
// "0012" into 12) except these numbers and booleans.
var NUMBER_COLUMNS_ = ["amount", "rate", "cad", "seed", "rot", "order", "travel_min", "usd"];
var LOG_NUMBER_COLUMNS_ = ["id", "undoes", "undone_by"];
var BOOLEAN_COLUMNS_ = ["simplify", "fixed", "booked"];

function isTextColumn(tab, header) {
  // Meals is all text: its "order" is what to order, not People's number.
  if (tab === "Meals") return true;
  // Bags is all text too, so 7 stays 7 and 0 stays 0.
  if (tab === "Bags") return true;
  if (NUMBER_COLUMNS_.indexOf(header) !== -1 || BOOLEAN_COLUMNS_.indexOf(header) !== -1) return false;
  if (tab === "Log" && LOG_NUMBER_COLUMNS_.indexOf(header) !== -1) return false;
  return true;
}

var ID_RE_ = /^[A-Za-z0-9][A-Za-z0-9_-]{7,39}$/;
var DAY_RE_ = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeCell(v) {
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(v)) return "'" + v;
  return v;
}

// Undoes sanitizeCell on read, whether or not Sheets kept the apostrophe in a
// plain-text cell: "'" followed by = + - @ tab or CR loses that one apostrophe.
function unsanitizeCell(v) {
  if (typeof v === "string" && /^'[=+\-@\t\r]/.test(v)) return v.slice(1);
  return v;
}

function rowToObj(headers, row) {
  var o = {};
  for (var i = 0; i < headers.length; i++) o[headers[i]] = i < row.length ? unsanitizeCell(row[i]) : "";
  return o;
}

function objToRow(headers, obj) {
  return headers.map(function (h) {
    var v = obj[h];
    return v === undefined || v === null ? "" : sanitizeCell(v);
  });
}

// ---- input checking ----

function fail_(message) { return { ok: false, message: message }; }

function isObj_(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }

function round2_(n) {
  var s = String(n);
  if (s.indexOf("e") !== -1) return Math.round(n * 100) / 100;
  return Number(Math.round(Number(s + "e2")) + "e-2");
}

function cents_(n) { return Math.round(Number(String(round2_(n)) + "e2")); }

function realDay_(s) {
  var y = Number(s.slice(0, 4)), m = Number(s.slice(5, 7)), d = Number(s.slice(8, 10));
  if (m < 1 || m > 12 || d < 1) return false;
  var leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  var dim = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return d <= dim[m - 1];
}

function validateExpense(input, peopleNames) {
  if (!isObj_(input)) return fail_("That didn’t come through properly.");
  var id = input.id, day = input.day, title = input.title, amount = input.amount;
  if (typeof id !== "string" || !ID_RE_.test(id)) return fail_("That line has a bad id.");
  if (typeof day !== "string" || (day !== "pre" && (!DAY_RE_.test(day) || !realDay_(day)))) return fail_("Pick a day.");
  if (typeof title !== "string") return fail_("Say what it was for.");
  title = title.trim();
  if (!title) return fail_("Say what it was for.");
  if (title.length > 80) return fail_("Keep the name under 80 letters.");
  if (typeof amount !== "number" || !isFinite(amount)) return fail_("Put in an amount.");
  if (input.currency !== TRIP_CURRENCY_ && input.currency !== HOME_CURRENCY_) return fail_("Use US or Canadian dollars.");
  var currency = input.currency;
  // Both currencies have cents.
  amount = round2_(amount);
  if (!(amount > 0)) return fail_("The amount has to be more than zero.");
  if (amount > 10000000) return fail_("That amount is too big.");
  if (typeof input.paidBy !== "string" || peopleNames.indexOf(input.paidBy) === -1) return fail_("Pick who paid.");
  var split = input.split;
  if (!Array.isArray(split) || split.length === 0) return fail_("Pick who shares it.");
  for (var i = 0; i < split.length; i++) {
    if (typeof split[i] !== "string" || peopleNames.indexOf(split[i]) === -1) return fail_("Someone in the split isn’t on this trip.");
    if (split.indexOf(split[i]) !== i) return fail_("Someone is in the split twice.");
  }
  var note = input.note === undefined || input.note === null ? "" : input.note;
  if (typeof note !== "string") return fail_("The note didn’t come through properly.");
  note = note.trim();
  if (note.length > 200) return fail_("Keep the note under 200 letters.");
  var kind = input.kind === undefined || input.kind === null ? "" : input.kind;
  if (kind !== "" && KINDS.indexOf(kind) === -1) return fail_("That kind isn’t one we know.");
  var mode = input.splitMode === undefined || input.splitMode === null || input.splitMode === "" ? "equal" : input.splitMode;
  var vals = input.splitVals === undefined || input.splitVals === null ? [] : input.splitVals;
  if (!Array.isArray(vals)) return fail_("The split didn’t come through properly.");
  if (mode === "equal") {
    vals = [];
  } else if (mode === "parts") {
    if (vals.length !== split.length) return fail_("Give every person a share.");
    for (var p = 0; p < vals.length; p++) {
      if (typeof vals[p] !== "number" || vals[p] % 1 !== 0 || vals[p] < 1 || vals[p] > 99) return fail_("Shares must be whole numbers from 1 to 99.");
    }
  } else if (mode === "exact") {
    if (vals.length !== split.length) return fail_("Give every person an amount.");
    var sum = 0;
    var rounded = [];
    for (var x = 0; x < vals.length; x++) {
      var v = vals[x];
      if (typeof v !== "number" || !isFinite(v) || !(v > 0)) return fail_("Every amount has to be more than zero.");
      var units = cents_(v);
      if (units < 1) return fail_("Every amount has to be at least one cent.");
      sum += units;
      rounded.push(units / 100);
    }
    var total = cents_(amount);
    if (sum !== total) return fail_("The amounts don’t add up to the total.");
    vals = rounded;
  } else {
    return fail_("That way of splitting isn’t one we know.");
  }
  return {
    ok: true,
    value: { id: id, day: day, title: title, amount: amount, currency: currency, paidBy: input.paidBy, split: split.slice(), splitMode: mode, splitVals: vals.slice(), note: note, kind: kind },
  };
}

function validatePayment(input, peopleNames) {
  if (!isObj_(input)) return fail_("That didn’t come through properly.");
  if (typeof input.id !== "string" || !ID_RE_.test(input.id)) return fail_("That payment has a bad id.");
  if (typeof input.from !== "string" || peopleNames.indexOf(input.from) === -1) return fail_("Pick who paid.");
  if (typeof input.to !== "string" || peopleNames.indexOf(input.to) === -1) return fail_("Pick who got paid.");
  if (input.from === input.to) return fail_("Nobody can pay themselves.");
  if (typeof input.cad !== "number" || !isFinite(input.cad)) return fail_("Put in an amount.");
  var cad = round2_(input.cad);
  if (!(cad > 0)) return fail_("The amount has to be more than zero.");
  if (cad > 100000) return fail_("That amount is too big.");
  if (typeof input.seed !== "number" || input.seed % 1 !== 0 || input.seed < 1) return fail_("That payment is missing its stamp.");
  if (typeof input.rot !== "number" || !isFinite(input.rot)) return fail_("That payment is missing its stamp.");
  var value = { id: input.id, from: input.from, to: input.to, cad: cad, seed: input.seed, rot: input.rot };
  // A payment handed over in US dollars (#100): the US dollars (to the cent,
  // above zero) and the rate (US$ per C$) they were turned into Canadian
  // dollars at, both or neither. cad is still what counts, and must be the US
  // dollars at that rate to the cent, worked in whole cents.
  var hasUsd = input.usd !== undefined && input.usd !== null;
  var hasRate = input.rate !== undefined && input.rate !== null;
  if (hasUsd || hasRate) {
    var usd = input.usd;
    var rate = input.rate;
    if (!hasUsd || !hasRate || typeof usd !== "number" || typeof rate !== "number" || !isFinite(usd) || !isFinite(rate) || !(usd > 0) || !(rate > 0) || cents_(usd) / 100 !== usd || usd > 100000) {
      return fail_(PAYMENT_TRIP_MISMATCH_);
    }
    if (Math.abs(cents_(cad) - Math.round(cents_(usd) / rate)) > 1) return fail_(PAYMENT_TRIP_MISMATCH_);
    value.usd = usd;
    value.rate = rate;
  }
  return { ok: true, value: value };
}
var PAYMENT_TRIP_MISMATCH_ = "That US dollar amount doesn\u2019t match its Canadian dollars.";

// A person's picture (Task 16): a square JPEG the phone has already shrunk,
// as a data address, or "" for none. Nothing else is ever stored or drawn.
var PHOTO_RE_ = /^data:image\/jpeg;base64,[A-Za-z0-9+\/]+={0,2}$/;
var PHOTO_MAX_ = 12000;
var PHOTO_BAD_ = "That picture couldn\u2019t be used. Try another.";
var PHOTO_HEAD_ = "data:image/jpeg;base64,";
// The address's shape, and its base64 part in whole 4-character groups.
function isPhoto_(ph) {
  return PHOTO_RE_.test(ph) && (ph.length - PHOTO_HEAD_.length) % 4 === 0;
}

function validatePersonPatch(patch) {
  if (!isObj_(patch)) return fail_("That didn’t come through properly.");
  var out = {};
  var keys = Object.keys(patch);
  if (keys.length === 0) return fail_("Nothing to change.");
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (k === "etransfer") {
      if (typeof patch.etransfer !== "string") return fail_("The e-Transfer address didn’t come through properly.");
      var t = patch.etransfer.trim();
      if (t.length > 80) return fail_("Keep the e-Transfer address under 80 letters.");
      out.etransfer = t;
    } else if (k === "simplify") {
      if (typeof patch.simplify !== "boolean") return fail_("Simplify has to be on or off.");
      out.simplify = patch.simplify;
    } else if (k === "photo") {
      var ph = patch.photo;
      if (typeof ph !== "string" || ph.length > PHOTO_MAX_ || (ph !== "" && !isPhoto_(ph))) return fail_(PHOTO_BAD_);
      out.photo = ph;
    } else {
      return fail_("You can only change the e-Transfer address, Simplify and your picture.");
    }
  }
  return { ok: true, value: out };
}

// ---- stops, stays and day headers ----

var DAY_PATCH_KEYS = ["city", "title", "lineJp", "lineEn", "lineColour", "fromJp", "fromEn", "toJp", "toEn"];
var TIME_RE_ = /^([01]\d|2[0-3]):[0-5]\d$/;
var COLOUR_RE_ = /^#[0-9A-Fa-f]{6}$/;

// The trimmed link when it is http(s) with no spaces and not too long, else "".
function safeUrl(v) {
  if (typeof v !== "string") return "";
  var t = v.trim();
  return t.length <= 500 && /^https?:\/\/\S+$/i.test(t) ? t : "";
}

// A picture address has to be https (a stop's photo is only checked as a link;
// a stay's is held to the https the message promises).
function safeHttpsUrl(v) {
  var u = safeUrl(v);
  return /^https:/i.test(u) ? u : "";
}

function optPhoto_(v, message) {
  if (v === undefined || v === null) return { ok: true, value: "" };
  if (typeof v !== "string") return fail_(message);
  if (v.trim() === "") return { ok: true, value: "" };
  // safeUrl takes nothing over 500 letters: say so, not that it isn't https.
  if (v.trim().length > 500) return fail_("That picture link is too long.");
  var u = safeHttpsUrl(v);
  return u ? { ok: true, value: u } : fail_(message);
}

function dayLabel(date) {
  var s = String(date);
  if (!DAY_RE_.test(s) || !realDay_(s)) return s;
  var d = new Date(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))));
  var wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
  var mo = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  return wd + " " + mo + " " + d.getUTCDate();
}

function validDay_(v) { return typeof v === "string" && DAY_RE_.test(v) && realDay_(v); }

// Optional text: absent is "", otherwise a string trimmed and kept to max letters.
function optText_(v, max, tooLong) {
  if (v === undefined || v === null) return { ok: true, value: "" };
  if (typeof v !== "string") return fail_("That didn’t come through properly.");
  var t = v.trim();
  if (t.length > max) return fail_(tooLong);
  return { ok: true, value: t };
}

// Optional link: absent or blank is "", otherwise it has to be http(s).
function optLink_(v, message) {
  if (v === undefined || v === null) return { ok: true, value: "" };
  if (typeof v !== "string") return fail_(message);
  if (v.trim() === "") return { ok: true, value: "" };
  var u = safeUrl(v);
  return u ? { ok: true, value: u } : fail_(message);
}

// A place is plain words or a pasted Maps link; anything starting http has to be a good link.
function optPlace_(v) {
  var r = optText_(v, 200, "Keep the place under 200 letters.");
  if (!r.ok) return r;
  if (/^https?:/i.test(r.value) && !safeUrl(r.value)) return fail_("That map link didn’t come through properly.");
  return r;
}

function optFlag_(v, message) {
  if (v === undefined || v === null) return { ok: true, value: false };
  if (typeof v !== "boolean") return fail_(message);
  return { ok: true, value: v };
}

// ---- where things are (lat, lng: numbers kept as text, "" when unknown) ----

var COORD_RE_ = /^-?\d{1,3}(\.\d+)?$/;
var COORD_BAD_ = "That map position didn\u2019t come through properly.";

// A coordinate as the Sheet keeps it: the number as text, else "".
function coordText_(v, max) {
  if (v === undefined || v === null || v === "") return "";
  var t = String(v).trim();
  if (!COORD_RE_.test(t)) return "";
  var n = Number(t);
  return isFinite(n) && Math.abs(n) <= max ? String(n) : "";
}

// { lat, lng } from a row: both or neither.
function coordsOf_(o) {
  var lat = coordText_(o.lat, 90);
  var lng = coordText_(o.lng, 180);
  return lat !== "" && lng !== "" ? { lat: lat, lng: lng } : { lat: "", lng: "" };
}

// Optional coordinates sent by the app (from a pasted Maps link): two
// strings, both empty (not on the map) or both a coordinate.
function optCoords_(lat, lng) {
  if ((lat === undefined || lat === null) && (lng === undefined || lng === null)) return { ok: true, value: { lat: "", lng: "" } };
  if (typeof lat !== "string" || typeof lng !== "string") return fail_(COORD_BAD_);
  if (lat.trim() === "" && lng.trim() === "") return { ok: true, value: { lat: "", lng: "" } };
  var c = { lat: coordText_(lat, 90), lng: coordText_(lng, 180) };
  if (c.lat === "" || c.lng === "") return fail_(COORD_BAD_);
  return { ok: true, value: c };
}

// Metres between two { lat, lng } (numbers or text), along the ground; NaN when either is not a coordinate.
function metresBetween_(a, b) {
  var p = coordsOf_(a || {}), q = coordsOf_(b || {});
  if (p.lat === "" || q.lat === "") return NaN;
  var rad = Math.PI / 180;
  var dLat = (Number(q.lat) - Number(p.lat)) * rad, dLng = (Number(q.lng) - Number(p.lng)) * rad;
  var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(Number(p.lat) * rad) * Math.cos(Number(q.lat) * rad) * Math.pow(Math.sin(dLng / 2), 2);
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// The position in a pasted Google Maps link (the place's pin !3d..!4d.., else,
// only in a place or search link, the map's centre @lat,lng), or null. Never
// from a directions link (its start may be where someone was) or a bare map
// view. The same rule as js/geo.js pointFromLink.
function pointFromLink(text) {
  if (typeof text !== "string") return null;
  var s = text.trim();
  if (/\/dir\//i.test(s)) return null;
  var m = /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/.exec(s);
  if (!m && /\/(?:place|search)\//i.test(s)) m = /@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/.exec(s);
  if (!m) return null;
  var c = coordsOf_({ lat: m[1], lng: m[2] });
  return c.lat === "" ? null : c;
}

// opts (2026-12-24, R6): { planner: true } for a stop as a pull writes it,
// whose note the planner wrote and may be up to PLAN_NOTE_MAX_ letters;
// { keptNote } for a phone's edit, so a long planner note it leaves as it is
// never blocks the save. A phone's own new note is held to 300.
function validateStop(input, dayDates, opts) {
  if (!isObj_(input)) return fail_("That didn’t come through properly.");
  if (typeof input.id !== "string" || !ID_RE_.test(input.id)) return fail_("That stop has a bad id.");
  if (!validDay_(input.date) || dayDates.indexOf(input.date) === -1) return fail_("Pick a day of the trip.");
  if (typeof input.title !== "string" || input.title.trim() === "") return fail_("Say what it is.");
  var title = input.title.trim();
  if (title.length > 80) return fail_("Keep the name under 80 letters.");
  var time = input.time === undefined || input.time === null ? "" : input.time;
  if (typeof time !== "string" || (time !== "" && !TIME_RE_.test(time))) return fail_("Use a time like 14:30.");
  var travel = input.travelMin === undefined || input.travelMin === null || input.travelMin === "" ? 0 : input.travelMin;
  if (typeof travel !== "number" || travel % 1 !== 0 || travel < 0 || travel > 600) return fail_("Minutes to get there must be a whole number from 0 to 600.");
  var detail = optText_(input.detail, 120, "Keep the detail under 120 letters.");
  if (!detail.ok) return detail;
  var there = optText_(input.gettingThere, 300, "Keep the directions under 300 letters.");
  if (!there.ok) return there;
  var fixed = optFlag_(input.fixed, "Fixed has to be on or off.");
  if (!fixed.ok) return fixed;
  var place = optPlace_(input.place);
  if (!place.ok) return place;
  var sign = optText_(input.signJp, 20, "Keep the sign name under 20 letters.");
  if (!sign.ok) return sign;
  var booked = optFlag_(input.booked, "Booked has to be on or off.");
  if (!booked.ok) return booked;
  var link = optLink_(input.link, "That link has to start with https://.");
  if (!link.ok) return link;
  var photo = optLink_(input.photo, "That photo link has to start with https://.");
  if (!photo.ok) return photo;
  var noteMax = 300;
  if (opts && (opts.planner === true || (typeof opts.keptNote === "string" && typeof input.note === "string" && input.note.trim() === opts.keptNote.trim()))) noteMax = PLAN_NOTE_MAX_;
  var note = optText_(input.note, noteMax, "Keep the note under 300 letters.");
  if (!note.ok) return note;
  var at = optCoords_(input.lat, input.lng);
  if (!at.ok) return at;
  var facts = {};
  for (var i = 0; i < TICKET_FACTS_.length; i++) {
    var key = TICKET_FACTS_[i];
    var max = key === "tkHow" ? 200 : key === "tkManage" ? 500 : TICKET_LIMITS.fact;
    var fact = optText_(input[key], max, "Keep each ticket detail under " + max + " letters.");
    if (key === "tkManage" && fact.ok && fact.value && !safeHttpsUrl(fact.value)) return fail_("The manage link has to start with https://.");
    if (!fact.ok) return fact;
    facts[key] = fact.value;
  }
  // For a taxi driver (#95): the stay's own words and limits.
  var nameJp = optText_(input.nameJp, 80, "Keep the Japanese name under 80 letters.");
  if (!nameJp.ok) return nameJp;
  var addressJp = optText_(input.addressJp, 200, "Keep the address under 200 letters.");
  if (!addressJp.ok) return addressJp;
  // A real ticket still to come (version 50): not a fact shown to staff.
  var later = tkLaterOf_(input.tkLater);
  if (later === null) return fail_("That ticket still to come didn’t come through properly.");
  // When a flight boards (#140): "HH:MM" or "", typed beside "Boarding pass".
  var boards = input.boards === undefined || input.boards === null ? "" : input.boards;
  if (typeof boards !== "string" || (boards !== "" && !TIME_RE_.test(boards))) return fail_("Use a boarding time like 09:20.");
  // A train's or bus's ride card line (js/ride.js; 2026-12-11): typed in the Sheet, kept as text.
  var ride = optText_(input.ride, 400, "Keep the ride line under 400 letters.");
  if (!ride.ok) return ride;
  // A card on file or a paid cancellation: one line, or none.
  var hold = optText_(input.hold, HOLD_MAX_, "Keep the card on file line under 160 letters.");
  if (!hold.ok) return hold;
  if (HOLD_BREAK_RE_.test(hold.value)) return fail_("Keep the card on file line on one line.");
  return {
    ok: true,
    value: { id: input.id, date: input.date, time: time, title: title, detail: detail.value, gettingThere: there.value, travelMin: travel, fixed: fixed.value, place: place.value, signJp: sign.value, booked: booked.value, link: link.value, photo: photo.value, note: note.value, lat: at.value.lat, lng: at.value.lng, tkRef: facts.tkRef, tkName: facts.tkName, tkPeople: facts.tkPeople, tkSeat: facts.tkSeat, tkHow: facts.tkHow, tkManage: facts.tkManage, nameJp: nameJp.value, addressJp: addressJp.value, tkLater: later, boards: boards, ride: ride.value, hold: hold.value },
  };
}

// The line on a stop's card on file or cancellation fee (Stops.hold): its
// longest, and what makes it more than one line
var HOLD_MAX_ = 160;
// (control characters, C0 to C1, as viewerNameOk), or lets it be read out of order (bidi marks).
var HOLD_BREAK_RE_ = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;
// A hold cell, read: one validateStop would refuse is no line at all (never
// one cut short), so a bad cell typed by hand never stalls a pull of its stop.
function cellHold_(v) {
  var t = cellText_(v).trim();
  return t.length > HOLD_MAX_ || HOLD_BREAK_RE_.test(t) ? "" : t;
}

// A stop's real ticket still to come: "" (none), "boarding" (a boarding pass
// at check-in), "pickup" (collected there) or "later" (it has not come yet).
// undefined and null are ""; anything else is null (refused).
var TK_LATER_ = ["", "boarding", "pickup", "later"];
function tkLaterOf_(v) {
  if (v === undefined || v === null) return "";
  return typeof v === "string" && TK_LATER_.indexOf(v) !== -1 ? v : null;
}

// { ok, value: the row's own } when v is the row's value now (trimmed alike), else null.
function keptForm_(v, was) {
  if (typeof v !== "string" || typeof was !== "string" || was.trim() === "") return null;
  return v.trim() === was.trim() ? { ok: true, value: was } : null;
}

// The longest entry on a self check-in stay (issue 136).
var ENTRY_MAX_ = 200;

// A stay's phone: digits, spaces, +, - and brackets, at least one digit.
var PHONE_RE_ = /^(?=.*[0-9])[0-9 +()\-]+$/;

// kept (an edit; fix round 1, I1): the stay's address for forms and phone as
// the row holds them now. A value the save leaves as it is passes unchecked,
// so one typed by hand in the Sheet never blocks a note or booking edit;
// only a new value is held to the limits and the phone's pattern.
function validateStay(input, kept) {
  if (!isObj_(input)) return fail_("That didn’t come through properly.");
  if (typeof input.id !== "string" || !ID_RE_.test(input.id)) return fail_("That stay has a bad id.");
  if (typeof input.name !== "string" || input.name.trim() === "") return fail_("Say where you’re staying.");
  var name = input.name.trim();
  if (name.length > 80) return fail_("Keep the name under 80 letters.");
  var nameJp = optText_(input.nameJp, 80, "Keep the Japanese name under 80 letters.");
  if (!nameJp.ok) return nameJp;
  var addressJp = optText_(input.addressJp, 200, "Keep the address under 200 letters.");
  if (!addressJp.ok) return addressJp;
  if (!validDay_(input.firstNight) || !validDay_(input.lastNight)) return fail_("Pick the first and last night.");
  if (input.lastNight < input.firstNight) return fail_("The last night can’t be before the first.");
  var note = optText_(input.note, 300, "Keep the note under 300 letters.");
  if (!note.ok) return note;
  var place = optPlace_(input.place);
  if (!place.ok) return place;
  var link = optLink_(input.link, "That link has to start with https://.");
  if (!link.ok) return link;
  var photo = optPhoto_(input.photo, "That photo link has to start with https://.");
  if (!photo.ok) return photo;
  // The booking on a stay: four facts, as a stop's ticket has (Room where a stop says Seat).
  var facts = {};
  for (var i = 0; i < STAY_FACTS_.length; i++) {
    var fact = optText_(input[STAY_FACTS_[i]], TICKET_LIMITS.fact, "Keep each booking detail under " + TICKET_LIMITS.fact + " letters.");
    if (!fact.ok) return fact;
    facts[STAY_FACTS_[i]] = fact.value;
  }
  // For forms (issue 88): the address in Latin letters and the phone.
  var keptAddress = keptForm_(input.addressEn, kept && kept.addressEn);
  var addressEn = keptAddress || optText_(input.addressEn, 160, "Keep the address for forms under 160 letters.");
  if (!addressEn.ok) return addressEn;
  var keptPhone = keptForm_(input.phone, kept && kept.phone);
  var phone = keptPhone || optText_(input.phone, 24, "Keep the phone number under 24 letters.");
  if (!phone.ok) return phone;
  if (!keptPhone && phone.value !== "" && !PHONE_RE_.test(phone.value)) return fail_("A phone number has only digits, spaces, +, - and brackets.");
  // Self check-in (issue 136): a yes or no, and how to get in, line breaks kept.
  // An entry the save leaves as it is passes unchecked, as the address for forms.
  if (input.selfCheckin !== undefined && typeof input.selfCheckin !== "boolean") return fail_("That didn’t come through properly.");
  var entry = keptForm_(input.entry, kept && kept.entry) || optText_(input.entry, ENTRY_MAX_, "Keep the entry under " + ENTRY_MAX_ + " letters.");
  if (!entry.ok) return entry;
  return {
    ok: true,
    value: { id: input.id, name: name, nameJp: nameJp.value, addressJp: addressJp.value, firstNight: input.firstNight, lastNight: input.lastNight, note: note.value, place: place.value, link: link.value, photo: photo.value, tkRef: facts.tkRef, tkName: facts.tkName, tkPeople: facts.tkPeople, tkRoom: facts.tkRoom, addressEn: addressEn.value, phone: phone.value, selfCheckin: input.selfCheckin === true, entry: entry.value.replace(/\r\n?/g, "\n") },
  };
}

// ---- papers for the whole trip (issue #94) ----
// A paper as the phone sends it: { id, kind, title, note }. kind is one of
// PAPER_KINDS; title up to 60 letters (needed); note up to 140, one line.
var PAPER_KINDS = ["insurance", "esim", "pass", "passport", "other"];
var PAPER_LIMITS = { title: 60, note: 140 };
// A paper's id: the app's own ids, or a short one typed into the Sheet by hand ("p1").
var PAPER_ID_RE_ = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
function validatePaper(input) {
  if (!isObj_(input)) return fail_("That didn’t come through properly.");
  if (typeof input.id !== "string" || !PAPER_ID_RE_.test(input.id)) return fail_("That paper has a bad id.");
  if (PAPER_KINDS.indexOf(input.kind) === -1) return fail_("Pick what kind of paper it is.");
  if (typeof input.title !== "string" || input.title.trim() === "") return fail_("Give the paper a name.");
  var title = input.title.replace(/\s+/g, " ").trim();
  if (title.length > PAPER_LIMITS.title) return fail_("Keep the name under " + PAPER_LIMITS.title + " letters.");
  var note = optText_(typeof input.note === "string" ? input.note.replace(/\s+/g, " ") : input.note, PAPER_LIMITS.note, "Keep the note under " + PAPER_LIMITS.note + " letters.");
  if (!note.ok) return note;
  return { ok: true, value: { id: input.id, kind: input.kind, title: title, note: note.value } };
}

function validateDayPatch(patch) {
  if (!isObj_(patch)) return fail_("That didn’t come through properly.");
  var keys = Object.keys(patch);
  if (keys.length === 0) return fail_("Nothing to change.");
  var out = {};
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (DAY_PATCH_KEYS.indexOf(k) === -1) return fail_("Only a day’s city, title, line and places can be changed.");
    var v = patch[k];
    if (typeof v !== "string") return fail_("That didn’t come through properly.");
    v = v.trim();
    if (k === "lineColour") {
      if (v !== "" && !COLOUR_RE_.test(v)) return fail_("Use a colour like #2FB6E8.");
    } else if (k === "title") {
      if (v.length > 80) return fail_("Keep the title under 80 letters.");
    } else if (v.length > 60) {
      return fail_("Keep each line, city and place under 60 letters.");
    }
    out[k] = v;
  }
  return { ok: true, value: out };
}

// ---- sheet row -> API shape ----

function cellDate_(v) {
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return "";
    if (typeof Utilities !== "undefined" && typeof Session !== "undefined") return Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd");
    return v.toISOString().slice(0, 10);
  }
  return v === undefined || v === null ? "" : String(v);
}

function cellStamp_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? "" : v.toISOString();
  return v === undefined || v === null ? "" : String(v);
}

function cellText_(v) { return v === undefined || v === null ? "" : String(v); }

function cellNum_(v) {
  if (v === "" || v === undefined || v === null) return 0;
  var n = Number(v);
  return isFinite(n) ? n : 0;
}

function cellList_(v) {
  if (v === undefined || v === null || v === "") return [];
  if (Array.isArray(v)) return v.map(cellText_);
  return String(v).split(",").map(function (s) { return s.trim(); }).filter(function (s) { return s !== ""; });
}

function cellSet_(v) { return v !== undefined && v !== null && v !== "" && !(v instanceof Date && isNaN(v.getTime())); }

function expenseFromRow(o) {
  return {
    id: cellText_(o.id),
    day: cellDate_(o.day),
    title: cellText_(o.title),
    amount: cellNum_(o.amount),
    currency: cellText_(o.currency),
    rate: cellNum_(o.rate),
    paidBy: cellText_(o.paid_by),
    split: cellList_(o.split),
    splitMode: cellText_(o.split_mode) || "equal",
    splitVals: cellList_(o.split_vals).map(Number),
    note: cellText_(o.note),
    kind: cellText_(o.kind),
    addedBy: cellText_(o.added_by),
    addedAt: cellStamp_(o.added_at),
    deleted: cellSet_(o.deleted_at),
    // Brought in from the planner (tied to a payment there): the phone shows
    // it locked (the Chicago app's rule, its version 6). Only whether it is
    // tied; the payment's id never leaves. Never written, never in the Log.
    fromPlanner: cellText_(o.planner_id) !== "",
  };
}

function paymentFromRow(o) {
  var p = {
    id: cellText_(o.id),
    from: cellText_(o.from),
    to: cellText_(o.to),
    cad: cellNum_(o.cad),
    stampedBy: cellText_(o.stamped_by),
    stampedAt: cellStamp_(o.stamped_at),
    seed: cellNum_(o.seed),
    rot: cellNum_(o.rot),
    removed: cellSet_(o.removed_at),
  };
  // Handed over in US dollars (#100): only when both cells hold a figure.
  var usd = cellNum_(o.usd);
  var rate = cellNum_(o.rate);
  if (usd > 0 && rate > 0) {
    p.usd = usd;
    p.rate = rate;
  }
  return p;
}

function personFromRow(o) {
  var off = o.simplify === false || String(o.simplify).trim().toUpperCase() === "FALSE";
  return { name: cellText_(o.name), initials: cellText_(o.initials), etransfer: cellText_(o.etransfer), simplify: !off, photo: cellText_(o.photo) };
}

function cellBool_(v) { return v === true || String(v).trim().toUpperCase() === "TRUE"; }

// A stop's time cell as "HH:MM", or "" when it holds no readable time. Typed
// by hand it may lack the leading zero (9:30). Sheets may hand a time cell
// back as a fraction of a day (0.5 is 12:00) or as a Date on its zero day in
// the sheet's zone: like cellDate_, that Date is read in the script's zone,
// and only on Apps Script; a reading with stray seconds (an old zone's local
// mean time on that 1899 day) is not trusted and counts as no time.
function cellTime_(v) {
  if (v instanceof Date) {
    if (isNaN(v.getTime()) || typeof Utilities === "undefined" || typeof Session === "undefined") return "";
    var hms = Utilities.formatDate(v, Session.getScriptTimeZone(), "HH:mm:ss");
    return /^([01]\d|2[0-3]):[0-5]\d:00$/.test(hms) ? hms.slice(0, 5) : "";
  }
  if (typeof v === "number") {
    if (!isFinite(v) || v < 0 || v >= 1) return "";
    var m = Math.round(v * 1440);
    if (m >= 1440) return "";
    return (m < 600 ? "0" : "") + Math.floor(m / 60) + ":" + (m % 60 < 10 ? "0" : "") + (m % 60);
  }
  var t = cellText_(v).trim();
  if (/^\d:[0-5]\d$/.test(t)) t = "0" + t;
  return TIME_RE_.test(t) ? t : "";
}

// Minutes to get there: a whole number from 0 up (rounded); anything else 0.
function cellMinutes_(v) {
  var n = cellNum_(v);
  return n > 0 ? Math.round(n) : 0;
}

function stopFromRow(o) {
  return {
    id: cellText_(o.id),
    date: cellDate_(o.date),
    time: cellTime_(o.time),
    title: cellText_(o.title),
    detail: cellText_(o.detail),
    gettingThere: cellText_(o.getting_there),
    travelMin: cellMinutes_(o.travel_min),
    fixed: cellBool_(o.fixed),
    place: cellText_(o.place),
    signJp: cellText_(o.sign_jp),
    booked: cellBool_(o.booked),
    link: safeUrl(cellText_(o.link)),
    photo: safeUrl(cellText_(o.photo)),
    note: cellText_(o.note),
    deleted: cellSet_(o.deleted_at),
    lat: coordsOf_(o).lat,
    lng: coordsOf_(o).lng,
    tkRef: cellText_(o.tk_ref),
    tkName: cellText_(o.tk_name),
    tkPeople: cellText_(o.tk_people),
    tkSeat: cellText_(o.tk_seat),
    tkHow: cellText_(o.tk_how).slice(0, 200),
    tkManage: safeHttpsUrl(cellText_(o.tk_manage)),
    nameJp: cellText_(o.name_jp),
    addressJp: cellText_(o.address_jp),
    // Typed in the Sheet too: trimmed and in any case, only the four values read; anything else is "".
    tkLater: tkLaterOf_(cellText_(o.tk_later).trim().toLowerCase()) || "",
    // When a flight boards (#140), read as the time column is.
    boards: cellTime_(o.boards),
    // A stop in its own time zone (typed in the Sheet only, read as Days.tz is:
    // "America/New_York"; blank: its day's zone). Its time and boarding time are
    // that zone's clock: the leg home after the date line (js/plan.js stopClocks).
    tz: dayZone_(o.tz),
    // The ride card's line (js/ride.js), as typed; a cell over 400 letters is no line (never one cut short).
    ride: cellText_(o.ride).length > 400 ? "" : cellText_(o.ride),
    // A card on file or a paid cancellation, one line (cellHold_).
    hold: cellHold_(o.hold),
    // Led by the planner's Plan tab (its day, time, name, booked and fixed),
    // and its ticket details by the Tickets tab; the day it was moved from
    // while its directions wait for a look (chi#16). Read from the cells each
    // time: never written from a phone or the connector, never kept in the Log.
    fromPlanner: cellText_(o.planner) === "yes",
    tkFromPlanner: cellText_(o.tk_planner) === "yes",
    movedFrom: cellDate_(o.moved_from),
    // Its note is the Plan tab's (A2): written by a pull only, never kept in the Log.
    noteFromPlanner: cellText_(o.note_planner) === "yes",
  };
}

function stayFromRow(o) {
  return {
    id: cellText_(o.id),
    name: cellText_(o.name),
    nameJp: cellText_(o.name_jp),
    addressJp: cellText_(o.address_jp),
    firstNight: cellDate_(o.first_night),
    lastNight: cellDate_(o.last_night),
    note: cellText_(o.note),
    place: cellText_(o.place),
    link: safeUrl(cellText_(o.link)),
    photo: safeHttpsUrl(cellText_(o.photo)),
    deleted: cellSet_(o.deleted_at),
    lat: coordsOf_(o).lat,
    lng: coordsOf_(o).lng,
    tkRef: cellText_(o.tk_ref),
    tkName: cellText_(o.tk_name),
    tkPeople: cellText_(o.tk_people),
    tkRoom: cellText_(o.tk_room),
    addressEn: cellText_(o.address_en),
    phone: cellText_(o.phone),
    // Typed in the Sheet too: "yes" (or TRUE, a ticked box) in any case is a self check-in stay.
    selfCheckin: SELF_CHECKIN_YES_.indexOf(cellText_(o.self_checkin).trim().toLowerCase()) !== -1,
    entry: cellText_(o.entry),
  };
}

var SELF_CHECKIN_YES_ = ["yes", "true"];

function paperFromRow(o) {
  return {
    id: cellText_(o.id),
    kind: PAPER_KINDS.indexOf(cellText_(o.kind).trim()) !== -1 ? cellText_(o.kind).trim() : "other",
    title: cellText_(o.title),
    note: cellText_(o.note),
    addedBy: cellText_(o.added_by),
    addedAt: cellStamp_(o.added_at),
    deleted: cellSet_(o.deleted_at),
  };
}

// ---- bags (the allowance on a flight's stub) ----

// A flight number as a Bags row or a stop writes it ("ZZ 0012", "zz12",
// "ZZ012"), compared form: "ZZ12"; "" when it is not one. A bare number takes
// the airline code given.
function flightNoKey(v, airline) {
  var t = cellText_(v).toUpperCase().replace(/\s+/g, "");
  var m = /^([A-Z][A-Z0-9]|[0-9][A-Z])0*(\d{1,4})$/.exec(t);
  if (m) return m[1] + String(Number(m[2]));
  var code = cellText_(airline).toUpperCase().replace(/\s+/g, "");
  if (/^\d{1,4}$/.test(t) && /^([A-Z][A-Z0-9]|[0-9][A-Z])$/.test(code)) return code + String(Number(t));
  return "";
}

var BAGS_MAX_ = 80;
var BAG_NOTES_MAX_ = 4;

function bagText_(v, max) { return cellText_(v).trim().slice(0, max); }
function bagKg_(v) { var t = cellText_(v).trim(); return /^\d{1,3}(\.\d)?$/.test(t) ? t : ""; }
function bagMin_(v) {
  var t = cellText_(v).trim();
  if (!/^\d{1,3}$/.test(t)) return "";
  var n = Number(t);
  return n >= 0 && n <= 300 ? n : "";
}

// The notes cell -> at most four { mark, text, hot }: one per line, a line
// starting "!" is hot, the mark is the part before the first ":" (up to four
// characters, else no mark and the whole line is the text).
function bagNotes_(v) {
  var out = [];
  cellText_(v).split(/\r?\n/).forEach(function (line) {
    if (out.length >= BAG_NOTES_MAX_) return;
    var t = line.trim();
    if (!t) return;
    var hot = t.charAt(0) === "!";
    if (hot) t = t.slice(1).trim();
    var mark = "";
    var i = t.search(/:/);
    if (i > 0 && i <= 4) { mark = t.slice(0, i).trim(); t = t.slice(i + 1).trim(); }
    if (!t) return;
    out.push({ mark: mark, text: t.slice(0, 140), hot: hot });
  });
  return out;
}

// One Bags row -> { flight, date, who, cabinKg, cabinPcs, cabinSize, checkedKg,
// checkedPcs, board, boardNote, dropMin, checkinMin, gateMin, where, notes,
// checkedOn }, or null when the flight is blank.
function bagFromRow(o) {
  var flight = flightNoKey(o.flight);
  if (!flight) return null;
  var date = cellDate_(o.date).trim();
  var on = cellDate_(o.checked_on).trim();
  return {
    flight: flight,
    date: DAY_RE_.test(date) ? date : "",
    who: bagText_(o.who, 40),
    cabinKg: bagKg_(o.cabin_kg),
    cabinPcs: bagText_(o.cabin_pcs, 80),
    cabinSize: bagText_(o.cabin_size, 80),
    checkedKg: bagKg_(o.checked_kg),
    checkedPcs: bagText_(o.checked_pcs, 80),
    board: bagText_(o.board, 80),
    boardNote: bagText_(o.board_note, 80),
    dropMin: bagMin_(o.drop_min),
    checkinMin: bagMin_(o.checkin_min),
    gateMin: bagMin_(o.gate_min),
    where: bagText_(o.where, 140),
    notes: bagNotes_(o.notes),
    checkedOn: DAY_RE_.test(on) && Number(on.slice(5, 7)) >= 1 && Number(on.slice(5, 7)) <= 12 && Number(on.slice(8, 10)) >= 1 && Number(on.slice(8, 10)) <= 31 ? on : "",
  };
}

// The Bags rows as the phones get them, in sheet order, at most BAGS_MAX_.
function bagsFromRows(rows) {
  var out = [];
  (rows || []).forEach(function (r) {
    var b = bagFromRow(r);
    if (b && out.length < BAGS_MAX_) out.push(b);
  });
  return out;
}

// ---- meals (the meal line on each day's ticket) ----

var MEAL_KINDS_ = ["breakfast", "lunch", "dinner"];
var MEAL_STATUSES_ = ["included", "flight", "planned"];
var MEAL_MAX_ = 160;
var MEAL_WHY_MAX_ = 240;
var MEALS_MAX_ = 150;
// A pick's photo: only a Commons picture (the food guide's), never any other host.
var MEAL_IMG_RE_ = /^https:\/\/upload\.wikimedia\.org\/\S+$/;

function mealText_(v, max) { return cellText_(v).trim().slice(0, max); }

// One Meals row -> { date, meal, rank, status, time, name, nameJp, order,
// walk, note, score, mapsQ, img, credit, why }, or null when its date is not a day
// or its meal is not one of the three.
function mealFromRow(o) {
  var date = cellDate_(o.date).trim();
  var meal = cellText_(o.meal).trim().toLowerCase();
  if (!DAY_RE_.test(date) || MEAL_KINDS_.indexOf(meal) === -1) return null;
  var rank = cellText_(o.rank).trim();
  var status = cellText_(o.status).trim().toLowerCase();
  var img = cellText_(o.img).trim();
  return {
    date: date,
    meal: meal,
    rank: rank === "2" ? 2 : 1,
    status: MEAL_STATUSES_.indexOf(status) !== -1 ? status : "",
    time: cellTime_(o.time),
    name: mealText_(o.name, MEAL_MAX_),
    nameJp: mealText_(o.name_jp, 60),
    order: mealText_(o.order, MEAL_MAX_),
    walk: mealText_(o.walk, MEAL_MAX_),
    note: mealText_(o.note, MEAL_MAX_),
    score: mealText_(o.score, MEAL_MAX_),
    mapsQ: mealText_(o.maps_q, 120),
    img: img.length <= 500 && MEAL_IMG_RE_.test(img) ? img : "",
    credit: mealText_(o.credit, MEAL_MAX_),
    why: mealText_(o.why, MEAL_WHY_MAX_),
  };
}

// The Meals rows as the phones get them: by date, meal (breakfast, lunch,
// dinner) and rank; at most two picks a meal, and a meal with a status row
// only that row; at most MEALS_MAX_ in all.
function mealsFromRows(rows) {
  var list = (rows || []).map(function (r, i) { var m = mealFromRow(r); return m ? { m: m, i: i } : null; })
    .filter(function (x) { return x !== null; });
  list.sort(function (a, b) {
    if (a.m.date !== b.m.date) return a.m.date < b.m.date ? -1 : 1;
    var k = MEAL_KINDS_.indexOf(a.m.meal) - MEAL_KINDS_.indexOf(b.m.meal);
    if (k) return k;
    return a.m.rank - b.m.rank || a.i - b.i;
  });
  var statusOf = {};
  list.forEach(function (x) { var key = x.m.date + " " + x.m.meal; if (x.m.status && !statusOf[key]) statusOf[key] = x; });
  var count = {};
  var out = [];
  for (var j = 0; j < list.length && out.length < MEALS_MAX_; j++) {
    var x = list[j];
    var key = x.m.date + " " + x.m.meal;
    if (statusOf[key]) {
      if (statusOf[key] === x) out.push(x.m);
      continue;
    }
    count[key] = (count[key] || 0) + 1;
    if (count[key] <= 2) out.push(x.m);
  }
  return out;
}

function dayFromRow(o) {
  var colour = cellText_(o.line_colour).trim();
  return {
    date: cellDate_(o.date),
    city: cellText_(o.city),
    title: cellText_(o.title),
    lineJp: cellText_(o.line_jp),
    lineEn: cellText_(o.line_en),
    lineColour: COLOUR_RE_.test(colour) ? colour : "",
    fromJp: cellText_(o.from_jp),
    fromEn: cellText_(o.from_en),
    toJp: cellText_(o.to_jp),
    toEn: cellText_(o.to_en),
    lat: coordsOf_(o).lat,
    lng: coordsOf_(o).lng,
    tz: dayZone_(o.tz),
    kind: cellText_(o.kind).trim().toLowerCase() === "eve" ? "eve" : "",
    // "" on an older Sheet without the column (until migrate).
    main: cellText_(o.main),
  };
}

// A Days.tz cell when it looks like a zone name ("America/New_York"), at
// most 40 letters; else "" (the trip's zone). The app checks it is a real one.
var DAY_ZONE_RE_ = /^[A-Za-z]+(\/[A-Za-z0-9_+-]+){1,2}$/;
function dayZone_(v) {
  var t = cellText_(v).trim();
  return t.length <= 40 && DAY_ZONE_RE_.test(t) ? t : "";
}

// ---- API shape -> sheet row ----
// Timestamps (added_at, deleted_at, stamped_at, removed_at) are left to the
// action that writes the row. Optional fields that are absent are left out, so
// the result can also be used as a patch.

function put_(o, key, v) { if (v !== undefined) o[key] = v; }

function expenseToRow(e) {
  var o = {};
  put_(o, "id", e.id);
  put_(o, "day", e.day);
  put_(o, "title", e.title);
  put_(o, "amount", e.amount);
  put_(o, "currency", e.currency);
  put_(o, "rate", e.rate);
  put_(o, "paid_by", e.paidBy);
  put_(o, "split", Array.isArray(e.split) ? e.split.join(",") : undefined);
  put_(o, "split_mode", e.splitMode);
  put_(o, "split_vals", Array.isArray(e.splitVals) ? e.splitVals.join(",") : undefined);
  put_(o, "note", e.note);
  put_(o, "kind", e.kind);
  put_(o, "added_by", e.addedBy);
  return o;
}

function paymentToRow(p) {
  var o = {};
  put_(o, "id", p.id);
  put_(o, "from", p.from);
  put_(o, "to", p.to);
  put_(o, "cad", p.cad);
  put_(o, "stamped_by", p.stampedBy);
  put_(o, "seed", p.seed);
  put_(o, "rot", p.rot);
  put_(o, "usd", p.usd);
  put_(o, "rate", p.rate);
  return o;
}

function stopToRow(s) {
  var o = {};
  put_(o, "id", s.id);
  put_(o, "date", s.date);
  put_(o, "time", s.time);
  put_(o, "title", s.title);
  put_(o, "detail", s.detail);
  put_(o, "getting_there", s.gettingThere);
  put_(o, "travel_min", s.travelMin);
  put_(o, "fixed", s.fixed);
  put_(o, "place", s.place);
  put_(o, "sign_jp", s.signJp);
  put_(o, "booked", s.booked);
  put_(o, "link", s.link);
  put_(o, "photo", s.photo);
  put_(o, "note", s.note);
  put_(o, "lat", s.lat);
  put_(o, "lng", s.lng);
  put_(o, "tk_ref", s.tkRef);
  put_(o, "tk_name", s.tkName);
  put_(o, "tk_people", s.tkPeople);
  put_(o, "tk_seat", s.tkSeat);
  put_(o, "tk_how", s.tkHow);
  put_(o, "tk_manage", s.tkManage);
  put_(o, "name_jp", s.nameJp);
  put_(o, "address_jp", s.addressJp);
  put_(o, "tk_later", s.tkLater);
  put_(o, "boards", s.boards);
  put_(o, "ride", s.ride);
  put_(o, "hold", s.hold);
  return o;
}

function stayToRow(s) {
  var o = {};
  put_(o, "id", s.id);
  put_(o, "name", s.name);
  put_(o, "name_jp", s.nameJp);
  put_(o, "address_jp", s.addressJp);
  put_(o, "first_night", s.firstNight);
  put_(o, "last_night", s.lastNight);
  put_(o, "note", s.note);
  put_(o, "place", s.place);
  put_(o, "link", s.link);
  put_(o, "photo", s.photo);
  put_(o, "lat", s.lat);
  put_(o, "lng", s.lng);
  put_(o, "tk_ref", s.tkRef);
  put_(o, "tk_name", s.tkName);
  put_(o, "tk_people", s.tkPeople);
  put_(o, "tk_room", s.tkRoom);
  put_(o, "address_en", s.addressEn);
  put_(o, "phone", s.phone);
  put_(o, "self_checkin", s.selfCheckin === undefined ? undefined : s.selfCheckin === true ? "yes" : "");
  put_(o, "entry", s.entry);
  return o;
}

// added_by and added_at only on an add (an edit never names them).
function paperToRow(p) {
  var o = {};
  put_(o, "id", p.id);
  put_(o, "kind", p.kind);
  put_(o, "title", p.title);
  put_(o, "note", p.note);
  put_(o, "added_by", p.addedBy);
  put_(o, "added_at", p.addedAt);
  return o;
}

function dayToRow(d) {
  var o = {};
  put_(o, "date", d.date);
  put_(o, "city", d.city);
  put_(o, "title", d.title);
  put_(o, "line_jp", d.lineJp);
  put_(o, "line_en", d.lineEn);
  put_(o, "line_colour", d.lineColour);
  put_(o, "from_jp", d.fromJp);
  put_(o, "from_en", d.fromEn);
  put_(o, "to_jp", d.toJp);
  put_(o, "to_en", d.toEn);
  put_(o, "lat", d.lat);
  put_(o, "lng", d.lng);
  return o;
}

// The rows setup() writes into an empty Sheet (also used by the test backend).
function setupSeedRows() {
  var days = [];
  for (var d = 10; d <= 20; d++) days.push({ date: "2037-12-" + d });
  return {
    Trip: [
      { key: "name", value: "Japan 2037" }, { key: "start", value: "2037-12-10" }, { key: "end", value: "2037-12-20" },
      { key: "home", value: HOME_CURRENCY_ }, { key: "currency", value: TRIP_CURRENCY_ }, { key: "tz", value: TRIP_TZ_ },
    ],
    People: [
      { name: "Mika", initials: "MI", order: 1, etransfer: "", simplify: true, email: "", photo: "" },
      { name: "Aron", initials: "AR", order: 2, etransfer: "", simplify: true, email: "", photo: "" },
      { name: "Tess", initials: "TE", order: 3, etransfer: "", simplify: true, email: "", photo: "" },
    ],
    Days: days,
  };
}

// ---- exchange rate ----

// A rate as it is stored and stamped on a line: four decimals (0.7234).
function rateRounded(x) {
  return Math.round(x * 10000) / 10000;
}

// Where the rate in use came from: today's stored rate is "live", an earlier
// day's (RATE_LAST) is "last", none at all means the stand-in 0.72, "fallback".
function rateSource(todayKeyValue, lastValue) {
  if (Number(todayKeyValue) > 0) return "live";
  if (Number(lastValue) > 0) return "last";
  return "fallback";
}

// The trip key check: whole keys only, and the time taken does not depend on
// where two keys of the same length first differ.
function sameKey(given, key) {
  if (typeof given !== "string" || typeof key !== "string" || key === "" || given.length !== key.length) return false;
  var diff = 0;
  for (var i = 0; i < key.length; i++) diff |= given.charCodeAt(i) ^ key.charCodeAt(i);
  return diff === 0;
}

// ---- personal keys (security, 2026-11-18) ----

// Bytes as lower-case hex. Apps Script's computeDigest gives signed bytes
// (-128..127); each is taken as its low 8 bits.
function hexOfBytes(bytes) {
  var out = "";
  for (var i = 0; i < bytes.length; i++) out += ("0" + (bytes[i] & 0xff).toString(16)).slice(-2);
  return out;
}

var KEY_HASH_RE_ = /^[0-9a-f]{64}$/;

// ---- plan edits made outside the app (issue 155) ----

// The tabs a phone's plan is read from: what a change written into the Sheet
// by hand, the Sheets API or a script must reach open phones for. Not the
// money (Expenses, Settlements: only the app and the planner's pull write
// them, and both move the revision), People (pictures: large, and changed in
// the app), the Log, the stamps or TicketData (a picture's data: large; its
// Tickets row changes with it).
var PLAN_TABS_ = ["Trip", "Days", "Stops", "Stays", "Papers", "Tickets", "Todos", "Meals", "Bags"];
// At most one look a minute, whatever the number of phones asking; when the
// revision moved since the print was kept (a save in the app, the
// connector, a hand edit), the next check looks at once, at most once every
// ten seconds, so that the phones reloading for that save are not handed a
// plan that an edit made just after it would leave behind.
var PLAN_LOOK_GAP_MS_ = 60 * 1000;
var PLAN_LOOK_MOVED_GAP_MS_ = 10 * 1000;

// Whether a look at the plan tabs is due: `last` is the cached time of the
// last one (ms as text, or null), nowMs this request's time, moved whether
// the revision moved since the print was kept. A last time that cannot be
// read, or one ahead of now (a clock set back), is due.
function planLookDue(last, nowMs, moved) {
  if (typeof nowMs !== "number" || !isFinite(nowMs)) return false;
  var t = last === null || last === undefined || last === "" ? NaN : Number(last);
  if (!isFinite(t) || nowMs < t) return true;
  return nowMs - t >= (moved ? PLAN_LOOK_MOVED_GAP_MS_ : PLAN_LOOK_GAP_MS_);
}

// The revision a kept print (PLAN_PRINT) was taken at; null when it can't be read.
function planKeptRev(kept) {
  var m = /^(\d+):(.+)$/.exec(typeof kept === "string" ? kept : "");
  return m ? Number(m[1]) : null;
}

// What a look does, from the print kept (PLAN_PRINT: "<rev>:<print>", or
// null), the trip's revision now and the print just taken (null: none
// taken). "none": nothing. "same": nothing changed. "keep": keep the new
// print without moving the revision (the first look, a kept print that can't
// be read, or one taken at another revision: a write moved it since, and the
// phones reload for that move). "bump": the plan changed at this same
// revision, written outside the app: move the revision once.
function planLookStep(kept, rev, print) {
  if (typeof print !== "string" || print === "") return "none";
  var m = /^(\d+):(.+)$/.exec(typeof kept === "string" ? kept : "");
  if (!m || Number(m[1]) !== rev) return "keep";
  return m[2] === print ? "same" : "bump";
}

// ---- the owner's roll call (issue 96) ----
// SEEN, one Script Property: { "<name>": { o, r, d } } for each person who
// has opened MAT on their own link. o: the day of the first such load,
// written once. r: 1 or 0, the last ready answer that person's phone sent
// (absent until one is). d: the day r last changed. Days are "YYYY-MM-DD"
// from the backend's own clock. Nothing else is kept: no time of day, no
// count, no device, nothing from a key.
var seenOwn_ = function (obj, k) { return Object.prototype.hasOwnProperty.call(obj, k); };

// SEEN as stored, keeping only entries of that shape (an entry with a good
// o and a broken r or d keeps its o alone). Anything unreadable (missing,
// not JSON, an array, not an object) is {}.
function seenFrom(raw) {
  var out = {};
  if (typeof raw !== "string" || raw === "") return out;
  var obj;
  try {
    obj = JSON.parse(raw);
  } catch (e) {
    return out;
  }
  if (!isObj_(obj)) return out;
  Object.keys(obj).forEach(function (name) {
    var v = obj[name];
    if (name === "" || name === "__proto__" || !isObj_(v) || typeof v.o !== "string" || !DAY_RE_.test(v.o)) return;
    var e = { o: v.o };
    if ((v.r === 0 || v.r === 1) && typeof v.d === "string" && DAY_RE_.test(v.d)) {
      e.r = v.r;
      e.d = v.d;
    }
    out[name] = e;
  });
  return out;
}

// SEEN after `name` loaded on their own link on `day`, with the ready
// answer their phone sent (only true or false count; anything else leaves r
// and d as they are). Entries for names not in `names` (the trip's people)
// are dropped. -> { seen, changed }; seen is a new object.
function seenAfter(seen, name, day, ready, names) {
  var list = Array.isArray(names) ? names : [];
  var out = {};
  var changed = false;
  var src = isObj_(seen) ? seen : {};
  Object.keys(src).forEach(function (k) {
    if (list.indexOf(k) === -1) {
      changed = true;
      return;
    }
    var e = { o: src[k].o };
    if (seenOwn_(src[k], "r")) {
      e.r = src[k].r;
      e.d = src[k].d;
    }
    out[k] = e;
  });
  if (typeof name !== "string" || name === "" || name === "__proto__" || list.indexOf(name) === -1 || typeof day !== "string" || !DAY_RE_.test(day)) {
    return { seen: out, changed: changed };
  }
  if (!seenOwn_(out, name)) {
    out[name] = { o: day };
    changed = true;
  }
  if (ready === true || ready === false) {
    var r = ready ? 1 : 0;
    if (!seenOwn_(out[name], "r") || out[name].r !== r) {
      out[name].r = r;
      out[name].d = day;
      changed = true;
    }
  }
  return { seen: out, changed: changed };
}

// The day a roll-call fact is dated (issue 96, review I1): where the group
// is. homeDay is the day in Toronto, tripDay the day in the trip's zone, both
// "YYYY-MM-DD" at the same moment; start the trip's first day. The Toronto day
// until the trip's first day has begun in the trip's zone, the trip-zone day
// from then on. A trip with no start: always Toronto.
function seenDay(homeDay, tripDay, start) {
  return typeof start === "string" && DAY_RE_.test(start) && typeof tripDay === "string" && DAY_RE_.test(tripDay) && tripDay >= start ? tripDay : homeDay;
}

// The roll call the owner's load is answered: one entry per person, in trip
// order. keys: PERSON_KEYS as personKeysFrom reads it (only each link's day
// is used). dayOf(iso) -> "YYYY-MM-DD": the day a link's ISO time is dated
// (seenDay's rule); without it, the ISO time's own first ten characters.
// -> [{ name, opened, ready, said, linkDay }]
function rollFrom(seen, names, keys, dayOf) {
  var s = isObj_(seen) ? seen : {};
  var k = isObj_(keys) ? keys : {};
  return (Array.isArray(names) ? names : []).map(function (name) {
    var e = seenOwn_(s, name) ? s[name] : null;
    var iso = seenOwn_(k, name) && k[name] && typeof k[name].at === "string" ? k[name].at : "";
    var at = !iso ? "" : typeof dayOf === "function" ? String(dayOf(iso) || "") : iso.slice(0, 10);
    return {
      name: name,
      opened: e ? e.o : "",
      ready: e && seenOwn_(e, "r") ? e.r === 1 : null,
      said: e && seenOwn_(e, "r") ? e.d : "",
      linkDay: DAY_RE_.test(at) ? at : "",
    };
  });
}

// PERSON_KEYS as stored ({ "<name>": { hash, at } }), keeping only entries
// whose hash is 64 hex characters. Anything else (missing, not JSON, not an
// object) is no personal keys at all.
// Chicago's mailLinks (chi main, Setup.js; not ported) hands a new link to the
// mail desk by writing the new key's hash beside the old one as `next`
// ({ hash, at, next }, or { hash: "", at: "", next } for someone with no link
// yet), and both work until the hand-over ends. A run cut off half way can
// leave a next behind on the live Sheet, and that person may hold only the
// mailed key: so an entry whose next is 64 hex characters is kept (hash ""
// when its own is not), with next, and keyHolder lets either in, exactly as
// on chi main (chi v11, so no key main issued is refused).
function personKeysFrom(raw) {
  var out = {};
  if (typeof raw !== "string" || raw === "") return out;
  var obj;
  try {
    obj = JSON.parse(raw);
  } catch (e) {
    return out;
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  Object.keys(obj).forEach(function (name) {
    var v = obj[name];
    if (name === "" || name === "__proto__" || !v || typeof v !== "object") return;
    var hashOk = typeof v.hash === "string" && KEY_HASH_RE_.test(v.hash);
    var nextOk = typeof v.next === "string" && KEY_HASH_RE_.test(v.next);
    if (!hashOk && !nextOk) return;
    out[name] = { hash: hashOk ? v.hash : "", at: hashOk && typeof v.at === "string" ? v.at : "" };
    if (nextOk) out[name].next = v.next;
  });
  return out;
}

// Every hash that opens this PERSON_KEYS entry (personKeysFrom's shape): its
// own and a waiting next (chi main's mailLinks), never "".
function personHashes(entry) {
  if (!entry || typeof entry !== "object") return [];
  return [entry.hash, entry.next].filter(function (h) { return typeof h === "string" && KEY_HASH_RE_.test(h); });
}

// Whether a stored PERSON_KEYS can be read: absent or empty (no personal
// keys yet), or a JSON object. Anything else (broken JSON, an array, null, a
// string) is a property someone broke by hand: not readable.
function personKeysReadable(raw) {
  if (raw === null || raw === undefined || raw === "") return true;
  if (typeof raw !== "string") return false;
  try {
    var obj = JSON.parse(raw);
    return !!obj && typeof obj === "object" && !Array.isArray(obj);
  } catch (e) {
    return false;
  }
}

// Whether a readable PERSON_KEYS holds an entry that personKeysFrom leaves
// out (wave C1): a hash cut short or a value mangled by hand. A key that
// matches nobody may then be that person's own, so it is not refused as
// bad_key (which would clear their phone) until the entry is mended.
function personKeysDamaged(raw) {
  if (typeof raw !== "string" || raw === "" || !personKeysReadable(raw)) return false;
  return Object.keys(JSON.parse(raw)).length !== Object.keys(personKeysFrom(raw)).length;
}

// Whether a PERSON_KEYS read as `raw` lists nobody although personal links
// were issued: the shared key was retired (retired "yes") or is not there
// (`shared` empty). Script Properties that read back empty for a moment
// would otherwise refuse every friend's own key as bad_key, which takes the
// trip off their phone (2026-12-10): such a request answers the plain server
// sentence instead. A brand-new trip still holds its shared key, so a wrong
// key there is bad_key as before.
function personKeysLost(raw, shared, retired) {
  if (Object.keys(personKeysFrom(raw)).length > 0) return false;
  return retired === "yes" || typeof shared !== "string" || shared === "";
}

// ---- links from the owner's phone (issue 92) ----
// The phone makes a key and sends only its SHA-256: no key ever reaches here.

// The 12-character mark of a stored entry: "" when there is none (undefined),
// "x" when it is there but unusable, else the first 12 characters of its hash.
// It says which link a change was planned against; it opens nothing.
function linkMark(rawEntry) {
  if (rawEntry === undefined) return "";
  return rawEntry && typeof rawEntry === "object" && typeof rawEntry.hash === "string" && KEY_HASH_RE_.test(rawEntry.hash) ? rawEntry.hash.slice(0, 12) : "x";
}

// Whether `hash` is 64 lowercase hex characters.
function linkHashOk(hash) {
  return typeof hash === "string" && KEY_HASH_RE_.test(hash);
}

// LINK_CHANGES (a JSON list of ISO times) without those 24 hours old or
// older, and without anything that is not a time. Unreadable: [].
var LINK_DAY_MS_ = 24 * 60 * 60 * 1000;
function linkChangesKept(raw, nowIso) {
  var list;
  try {
    list = JSON.parse(raw || "[]");
  } catch (e) {
    return [];
  }
  if (!Array.isArray(list)) return [];
  var from = Date.parse(nowIso) - LINK_DAY_MS_;
  return list.filter(function (t) { return typeof t === "string" && Date.parse(t) > from; });
}

// LINK_SPENT: the marks of hashes taken off, [{ a: ISO time, m: mark }],
// oldest first. null when it is there but is not exactly that (a hand edit):
// nobody can then tell which links were taken off. Absent: [].
function linkSpentFrom(raw) {
  if (raw === null || raw === undefined || raw === "") return [];
  var list;
  try {
    list = JSON.parse(raw);
  } catch (e) {
    return null;
  }
  if (!Array.isArray(list)) return null;
  var good = list.every(function (e) { return e && typeof e === "object" && typeof e.a === "string" && isFinite(Date.parse(e.a)) && typeof e.m === "string" && /^[0-9a-f]{12}$/.test(e.m); });
  return good ? list : null;
}

// LINK_SPENT with these hashes added at nowIso. Kept for 14 days and at most
// LINK_SPENT_MAX_ of them, the newest (about 3.5 KB of a property's 9): past
// that the oldest goes. Twelve new links a day and the editor's own runs stay
// far under it for days, and a request can only be minutes late.
var LINK_SPENT_MAX_ = 60;
var LINK_SPENT_MS_ = 14 * 24 * 60 * 60 * 1000;
function linkSpentWith(raw, hashes, nowIso) {
  var from = Date.parse(nowIso) - LINK_SPENT_MS_;
  var kept = (linkSpentFrom(raw) || []).filter(function (e) { return Date.parse(e.a) > from; }).map(function (e) { return { a: e.a, m: e.m }; });
  hashes.forEach(function (h) { kept.push({ a: nowIso, m: h.slice(0, 12) }); });
  return kept.slice(-LINK_SPENT_MAX_);
}

// Who holds a key: { kind: "person", name } | { kind: "check" } |
// { kind: "shared" } | null. given is the key as sent, givenHash its SHA-256
// in hex, shared the shared trip key (null or "" once retired: then nothing
// matches it), people PERSON_KEYS as personKeysFrom reads it, checkHash the
// release check's key hash. Every stored hash is compared, the same way
// whatever matches (no early exit), and an empty key never matches anything.
function keyHolder(given, givenHash, shared, people, checkHash) {
  if (typeof given !== "string" || given === "" || typeof givenHash !== "string" || !KEY_HASH_RE_.test(givenHash)) return null;
  var person = null;
  var names = Object.keys(people || {});
  for (var i = 0; i < names.length; i++) {
    var entry = people[names[i]];
    // Both compared every time (no early exit): the own hash, then a waiting next (chi main).
    var hit = sameKey(givenHash, entry.hash);
    var hitNext = sameKey(givenHash, typeof entry.next === "string" ? entry.next : "");
    if ((hit || hitNext) && person === null) person = names[i];
  }
  var check = typeof checkHash === "string" && KEY_HASH_RE_.test(checkHash) && sameKey(givenHash, checkHash);
  var isShared = typeof shared === "string" && shared !== "" && sameKey(given, shared);
  if (person !== null) return { kind: "person", name: person };
  if (check) return { kind: "check" };
  if (isShared) return { kind: "shared" };
  return null;
}

// ---- look-only links (issue 103) ----
// A viewer (someone at home) holds a link that sees Days and nothing else.
// VIEWER_KEYS keeps only each key's SHA-256, as PERSON_KEYS does.

// The viewer whose stored hash is givenHash, or null. Every entry is
// compared, the same way whatever matches (no early exit), as keyHolder does.
function viewerOf(givenHash, viewers) {
  if (typeof givenHash !== "string" || !KEY_HASH_RE_.test(givenHash)) return null;
  var found = null;
  var names = Object.keys(viewers || {});
  for (var i = 0; i < names.length; i++) {
    var hit = sameKey(givenHash, viewers[names[i]].hash);
    if (hit && found === null) found = names[i];
  }
  return found;
}

// A name a look-only link can be kept under: its own trim, 1 to 24
// characters, no control character or line break, not "__proto__", and
// nobody's on the trip (compared in lower case), so a viewer is never taken
// for a person anywhere a name is shown or checked.
function viewerNameOk(name, peopleNames) {
  if (typeof name !== "string" || name !== name.trim() || name.length < 1 || name.length > 24 || name === "__proto__") return false;
  for (var i = 0; i < name.length; i++) {
    var c = name.charCodeAt(i);
    // Control characters (C0, DEL, C1) and the line and paragraph separators.
    if (c < 0x20 || (c >= 0x7f && c <= 0x9f) || c === 0x2028 || c === 0x2029) return false;
  }
  var low = name.toLowerCase();
  return !(peopleNames || []).some(function (n) { return typeof n === "string" && n.toLowerCase() === low; });
}

// What a viewer's load carries, by allowlist: each starts from nothing (or
// from a blank row, so every key is there) and copies only what is named
// here. A column added later stays blank for a viewer until it is listed.
// (detail and title are words js/meet.js already pastes into a chat; note
// and gettingThere are where a code gets typed by hand, so they stay out.)
var VIEWER_TRIP_KEYS_ = ["name", "start", "end", "tz"];
var VIEWER_STOP_KEYS_ = ["id", "date", "time", "title", "detail", "place", "signJp", "fixed", "booked", "photo", "lat", "lng", "travelMin", "boards", "tz"];
var VIEWER_STAY_KEYS_ = ["id", "name", "firstNight", "lastNight"];
function viewerCopy_(out, from, keys) {
  keys.forEach(function (k) { if (from && Object.prototype.hasOwnProperty.call(from, k)) out[k] = from[k]; });
  return out;
}
function viewerTrip(trip) { return viewerCopy_({}, trip, VIEWER_TRIP_KEYS_); }
function viewerStop(stop) { return viewerCopy_(stopFromRow({}), stop, VIEWER_STOP_KEYS_); }
function viewerStay(stay) { return viewerCopy_(stayFromRow({}), stay, VIEWER_STAY_KEYS_); }

// ---- hidden stops (a surprise, 2026-12-25) ----
// A stop with a row in the Hidden tab. Until reveal_at, the people named in
// hidden_from, every look-only link, the shared key and the check key get the
// Stops row as it is (the cover); everyone else on their own link, and the
// Claude connector, get the Hidden row's non-empty cells laid over it. After
// reveal_at everyone does. Hidden values are read only on the way out:
// nothing here or in a write path writes one anywhere.

// [Hidden column, stop field]: the cells a Hidden row may lay over a stop.
var HIDDEN_COLS_ = [["title", "title"], ["place", "place"], ["detail", "detail"], ["getting_there", "gettingThere"],
  ["travel_min", "travelMin"], ["note", "note"], ["lat", "lat"], ["lng", "lng"], ["link", "link"], ["photo", "photo"],
  ["tk_ref", "tkRef"], ["tk_name", "tkName"], ["tk_seat", "tkSeat"], ["tk_how", "tkHow"], ["tk_manage", "tkManage"], ["hold", "hold"]];
// reveal_at: ISO with a zone ("2037-12-12T17:15:00-06:00" or "...Z"); anything else never opens.
var HIDDEN_AT_RE_ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/;
// The Hidden cells whose words the net keeps out of a non-seeing answer (hiddenScrub), from this many letters.
// Not tk_name or tk_how: a name on a booking or how to get in is often the same on other bookings (fix round 1, I1).
// Nor hold: "Card on file" opens other stops' lines too, and their fee must be read whole (hiddenCover keeps it off the cover).
var HIDDEN_TEXT_COLS_ = ["title", "place", "detail", "getting_there", "note", "link", "photo", "tk_ref", "tk_manage"];
var HIDDEN_TEXT_MIN_ = 5;
var HIDDEN_TITLE_CUT_ = 20;

// The Hidden tab's rows, read: one entry per stop id (the first row for an id
// wins; a row with no stop_id is no row). names: the People names, in trip
// order (from: only names on the trip count; [] when the caller needs no
// person's view).
// -> [{ id, from, fromOk, revealAt, revealMs, over, texts }]
// from: the names hidden_from lists; fromOk: it lists at least one and every
// one is on the trip (else the stop is hidden from everyone but the owner).
// revealAt: the cell as typed when it can be read, else "" (never opens).
// over: { field: value } the stop fields the row overrides, cleaned as a
// Stops row is (stopFromRow); lat and lng only as a readable pair, and a
// place with no pair blanks the pin (the Stops pin was found for the cover's
// words: no pin beats a wrong pin). texts: the row's words for the net.
function hiddenFromRows(rows, names) {
  var out = [];
  var seen = {};
  var list = Array.isArray(names) ? names : [];
  (Array.isArray(rows) ? rows : []).forEach(function (row) {
    if (!row || typeof row !== "object") return;
    var id = cellText_(row.stop_id).trim();
    if (id === "" || Object.prototype.hasOwnProperty.call(seen, id)) return;
    seen[id] = true;
    var from = cellText_(row.hidden_from).split(",").map(function (n) { return n.trim(); }).filter(function (n) { return n !== ""; });
    var fromOk = from.length > 0 && from.every(function (n) { return list.indexOf(n) !== -1; });
    var at = cellText_(row.reveal_at).trim();
    var revealMs = HIDDEN_AT_RE_.test(at) && isFinite(Date.parse(at)) ? Date.parse(at) : null;
    var clean = stopFromRow(row);
    var over = {};
    HIDDEN_COLS_.forEach(function (c) {
      if (c[0] === "lat" || c[0] === "lng") return;
      if (cellText_(row[c[0]]).trim() !== "") over[c[1]] = clean[c[1]];
    });
    if (clean.lat !== "" && clean.lng !== "") {
      over.lat = clean.lat;
      over.lng = clean.lng;
    } else if (Object.prototype.hasOwnProperty.call(over, "place")) {
      over.lat = "";
      over.lng = "";
    }
    var texts = [];
    var addText = function (t) {
      if (typeof t !== "string") return;
      t = t.trim();
      if (t.length >= HIDDEN_TEXT_MIN_ && texts.indexOf(t) === -1) texts.push(t);
    };
    HIDDEN_TEXT_COLS_.forEach(function (col) {
      var raw = cellText_(row[col]).trim();
      if (raw === "") return;
      addText(raw);
      // The value as a stop carries it, where cleaning changed it (a long how-to cut at 200).
      var field = HIDDEN_COLS_.filter(function (c) { return c[0] === col; })[0][1];
      addText(clean[field]);
    });
    var title = cellText_(row.title).trim();
    if (title.length > HIDDEN_TITLE_CUT_) addText(title.slice(0, HIDDEN_TITLE_CUT_));
    out.push({ id: id, from: from, fromOk: fromOk, revealAt: revealMs === null ? "" : at, revealMs: revealMs, over: over, texts: texts });
  });
  return out;
}

// Whether a hidden stop is open to everyone at nowMs. An unreadable reveal_at never opens.
function hiddenOpen(h, nowMs) {
  return !!h && h.revealMs !== null && typeof nowMs === "number" && isFinite(nowMs) && nowMs >= h.revealMs;
}

// Whether holder may see a hidden stop before its reveal. owner: the trip's
// first person by order. The connector does; a look-only link, the shared
// key, the check key and the timer never do; a person does unless named
// (a hidden_from that can't be read hides it from all but the owner).
function hiddenSees(h, holder, owner) {
  if (!h || !holder) return false;
  if (holder.kind === "claude") return true;
  if (holder.kind !== "person") return false;
  if (!h.fromOk) return typeof owner === "string" && owner !== "" && holder.name === owner;
  return h.from.indexOf(holder.name) === -1;
}

// A copy of stop with the Hidden row laid over it; tell: also say so
// (hidden: who it is hidden from, when it opens, the cover's title and the
// fields the tab decides), for a seeing holder's phone before the reveal.
function hiddenOver(stop, h, tell) {
  var out = {};
  Object.keys(stop || {}).forEach(function (k) { out[k] = stop[k]; });
  Object.keys(h.over).forEach(function (k) { out[k] = h.over[k]; });
  if (tell) {
    out.hidden = {
      // A hidden_from naming nobody on the trip hides it from everyone but the owner: told as no names.
      from: h.fromOk ? h.from.slice() : [],
      revealAt: h.revealAt,
      cover: stop && typeof stop.title === "string" ? stop.title : "",
      fields: HIDDEN_COLS_.map(function (c) { return c[1]; }),
    };
  }
  return out;
}

// The cover as someone who may not see the stop yet gets it: with no
// card on file line, even one typed on the Stops row (it may be from before
// the stop was hidden). Changes and returns stop.
function hiddenCover(stop) {
  if (stop) stop.hold = "";
  return stop;
}

// Whether the soonest reveal kept in HIDDEN_NEXT (ms as text) has come.
function hiddenDue(next, nowMs) {
  if (typeof next !== "string" || next.trim() === "" || typeof nowMs !== "number" || !isFinite(nowMs)) return false;
  var n = Number(next);
  return isFinite(n) && nowMs >= n;
}

// One string with each of texts (longest first), in any case, put as "…".
// A string whose lower case has another length (a few letters outside
// English) is blanked whole when it holds one: never a cut in the wrong place.
function hiddenScrubText_(s, texts) {
  var hits = 0;
  for (var i = 0; i < texts.length; i++) {
    var t = texts[i];
    var low = s.toLowerCase();
    var tl = t.toLowerCase();
    var at = low.indexOf(tl);
    if (at === -1) continue;
    if (low.length !== s.length) return { value: "…", hits: hits + 1 };
    var out = "";
    var from = 0;
    while (at !== -1) {
      out += s.slice(from, at) + "…";
      from = at + t.length;
      hits++;
      at = low.indexOf(tl, from);
    }
    s = out + s.slice(from);
  }
  return { value: s, hits: hits };
}

// The keys whose strings the net looks at: words a person types (fix round 1, I1). Never an id, a date, a
// time, a zone, a link or a code, and never anything under trip or people.
var HIDDEN_FREE_KEYS_ = ["title", "detail", "note", "place", "gettingThere", "summary", "message", "what", "main", "hold"];
var HIDDEN_NEVER_KEYS_ = ["trip", "people"];

// value with every text in texts put as "…" in each free-text string it holds (a string under one of
// HIDDEN_FREE_KEYS_, in objects and arrays at any depth; a bare string given alone too), nothing under
// trip or people (a copy; keys, numbers and every other string are never touched). -> { value, hits }.
function hiddenScrub(value, texts) {
  var list = (Array.isArray(texts) ? texts : []).filter(function (t) { return typeof t === "string" && t !== ""; })
    .slice().sort(function (a, b) { return b.length - a.length; });
  var hits = 0;
  var walk = function (v, free) {
    if (typeof v === "string") {
      if (!free || !list.length) return v;
      var r = hiddenScrubText_(v, list);
      hits += r.hits;
      return r.value;
    }
    if (Array.isArray(v)) return v.map(function (x) { return walk(x, free); });
    if (v && typeof v === "object") {
      var o = {};
      Object.keys(v).forEach(function (k) {
        o[k] = HIDDEN_NEVER_KEYS_.indexOf(k) !== -1 ? v[k] : walk(v[k], HIDDEN_FREE_KEYS_.indexOf(k) !== -1);
      });
      return o;
    }
    return v;
  };
  var out = walk(value, true);
  return { value: out, hits: hits };
}

// Text for the owner's log with anything secret blanked: each of `secrets`
// (keys, tokens, ids of 5 characters or more) wherever it appears, and any
// run of 20 or more letters, digits, - or _ (the shape of a key, a token or
// a spreadsheet id) in case one was not on the list.
function blankSecrets(text, secrets) {
  var s = String(text);
  (secrets || []).forEach(function (x) {
    if (typeof x === "string" && x.length >= 5) s = s.split(x).join("(hidden)");
  });
  return s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, "(hidden)").replace(/[A-Za-z0-9_-]{20,}/g, "(hidden)");
}

// Whether to fetch today's rate: only when today's is not stored yet and the
// last failed fetch (failAtIso) was not within the past hour.
function shouldFetchRate(todayKeyValue, failAtIso, nowIso) {
  if (Number(todayKeyValue) > 0) return false;
  var failAt = failAtIso ? Date.parse(failAtIso) : NaN;
  var now = Date.parse(nowIso);
  if (isNaN(failAt) || isNaN(now)) return true;
  var since = now - failAt;
  return !(since >= 0 && since < 60 * 60 * 1000);
}

// ---- history and undo ----

// ---- never more than is owed (#164) ----

// The money lines the sums can read, as the phones keep them (js/store.js
// unreadable): live expenses whose names are on the trip, with an amount,
// and a rate on a US dollar line; payments not removed, between two people on the
// trip, above zero. d: { expenses, payments } as load gives them. Pure.
function moneyLines(d, names) {
  var isName = function (n) { return typeof n === "string" && names.indexOf(n) !== -1; };
  var pos = function (n) { return typeof n === "number" && isFinite(n) && n > 0; };
  var expenses = (d.expenses || []).filter(function (x) {
    if (x.deleted || !isName(x.paidBy) || !Array.isArray(x.split) || !x.split.length || !x.split.every(isName)) return false;
    if (!pos(x.amount) || (x.currency !== TRIP_CURRENCY_ && x.currency !== HOME_CURRENCY_)) return false;
    if (x.currency === TRIP_CURRENCY_ && !pos(x.rate)) return false;
    if (x.splitMode === "parts" || x.splitMode === "exact") {
      if (!Array.isArray(x.splitVals) || x.splitVals.length !== x.split.length || !x.splitVals.every(pos)) return false;
    }
    return true;
  });
  var payments = (d.payments || []).filter(function (x) {
    return !x.removed && isName(x.from) && isName(x.to) && x.from !== x.to && pos(x.cad);
  });
  return { expenses: expenses, payments: payments };
}

// What a payment may be, in cents, a C$1.00 slack aside, by the plan every
// phone draws (the trip's one Simplify setting, #165): with Simplify on, the
// smaller of what the payer owes overall and the receiver is owed overall
// (a fewest-payments transfer is never more than either); with it off, what
// the payer owes the receiver directly (pairCents, as direct() gives it).
// Judged by the trip's setting, never the larger of the two, so a second
// stamp of the same transfer finds no room in either plan (review I1).
// bal: cents each, as balances() gives them. Pure.
var OVERPAY_SLACK_CENTS_ = 100;
function payRoom(bal, pairCents, from, to, simplify) {
  if (simplify === false) return Math.max(0, Number(pairCents) || 0);
  var owes = Math.max(0, -(Number(bal && bal[from]) || 0));
  var owed = Math.max(0, Number(bal && bal[to]) || 0);
  return Math.min(owes, owed);
}

// Whether a payment of `cad` dollars pays more than `room` cents by more
// than the slack (a US dollar payment counts its Canadian dollars at the rate it was
// stamped at, so today's rate and rounding stay within it). Pure.
function overpays(cad, room) {
  return Math.round(Number(cad) * 100) - room > OVERPAY_SLACK_CENTS_;
}

// The newest payment from `from` to `to` stamped in the 24 hours before
// nowMs (payments: the live ones), or null. Pure.
var RECENT_STAMP_MS_ = 24 * 3600000;
function recentStamp(payments, from, to, nowMs) {
  var best = null;
  (payments || []).forEach(function (p) {
    if (!p || p.removed || p.from !== from || p.to !== to) return;
    var at = Date.parse(p.stampedAt);
    if (!isFinite(at) || nowMs - at > RECENT_STAMP_MS_ || at - nowMs > RECENT_STAMP_MS_) return;
    if (!best || at > Date.parse(best.stampedAt)) best = p;
  });
  return best;
}

// Whether `from` has a live payment, other than `exceptId` itself, that was
// not live when `exceptId` was removed: one stamped since, or one put back
// since (it keeps its old stamped_at; fix round 2) (#177).
// A removed stamp is put back unchecked when its payer has no such payment:
// that only reverses the removal, and a live stamp is never judged again when
// the sums move. Once there is one, the put-back may pay twice, so it is judged
// as a new stamp. payments: as paymentFromRow gives them. log: the Log's
// payment rows as parseLogRow gives them ({ id, kind, ref, after }); each
// row's after is the payment as that change left it, and ids run in order.
// The removal is the newest Log row that left `exceptId` removed; a payment is
// "since" when its newest row before that one left it removed, or it has
// none before it. With no Log row for the removal, or none for a payment (a
// row typed in the Sheet), its stamped_at against `removedAt` (an ISO
// instant) decides; an unknown removal time counts as yes (judged). Pure.
function paidSince(payments, from, removedAt, exceptId, log) {
  var rows = (log || []).filter(function (e) { return e && e.kind === "payment" && isFinite(Number(e.id)); });
  rows.sort(function (a, b) { return Number(a.id) - Number(b.id); });
  var liveAfter = function (e) { return !!(e.after && typeof e.after === "object" && e.after.removed !== true); };
  var cut = null;
  rows.forEach(function (e) { if (String(e.ref) === exceptId && !liveAfter(e)) cut = Number(e.id); });
  var since = Date.parse(removedAt);
  return (payments || []).some(function (p) {
    if (!p || p.removed || p.id === exceptId || p.from !== from) return false;
    var mine = rows.filter(function (e) { return String(e.ref) === p.id; });
    if (cut !== null && mine.length) {
      var before = mine.filter(function (e) { return Number(e.id) < cut; });
      return !before.length || !liveAfter(before[before.length - 1]);
    }
    if (!isFinite(since)) return true;
    var at = Date.parse(p.stampedAt);
    return isFinite(at) && at >= since;
  });
}

// "14:30": an instant's hour and minute on the trip's clock (its fixed
// offset, TRIP_UTC_OFFSET_MS_), for a refusal's sentence; the phone says it
// on its own clock. Pure.
function tripClock_(iso) {
  var ms = Date.parse(iso);
  if (!isFinite(ms)) return "";
  var d = new Date(ms + TRIP_UTC_OFFSET_MS_);
  var two = function (n) { return (n < 10 ? "0" : "") + n; };
  return two(d.getUTCHours()) + ":" + two(d.getUTCMinutes());
}

// The refusal of a payment that pays too much (#164): its sentence and
// what the phone needs to say it on its own clock. recent: a payment
// between the same two people in the last 24 hours (recentStamp), or null,
// named only when its amount covers the excess;
// room: what may be paid, in cents (payRoom). Pure.
function overpayRefusal(p, recent, room) {
  // Said only when that stamp explains the excess (review M4): a typed amount
  // above what is left after a part payment says what is owed now instead.
  var excess = Math.round(Number(p.cad) * 100) - room;
  if (recent && excess <= Math.round(Number(recent.cad) * 100) + OVERPAY_SLACK_CENTS_) {
    return {
      message: (recent.stampedBy || recent.from) + " already stamped this at " + tripClock_(recent.stampedAt),
      detail: { by: recent.stampedBy || recent.from, at: recent.stampedAt },
    };
  }
  return { message: "That is more than " + p.from + " owes now (" + money_(room / 100, HOME_CURRENCY_) + ")", detail: { who: p.from, owes: room } };
}

// " (US$170.00 at US$0.7234)" for a payment handed over in US dollars
// (#100), else "". The rate is US$ per C$, to four decimals, as the slip says it.
function paymentTrip_(p) {
  if (!(Number(p.usd) > 0 && Number(p.rate) > 0)) return "";
  return " (" + money_(p.usd, TRIP_CURRENCY_) + " at " + TRIP_SIGN_ + Number(p.rate).toFixed(4) + ")";
}

// An amount as History writes it: "$12.50" at home, "US$12.50" for the trip's
// currency (never a bare $ for US dollars). Both have cents.
function money_(n, currency) {
  var neg = n < 0;
  var parts = Math.abs(n).toFixed(2).split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg ? "-" : "") + (currency === HOME_CURRENCY_ ? HOME_SIGN_ : TRIP_SIGN_) + parts.join(".");
}

function same_(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

function expenseDiff_(before, after) {
  if (before.amount !== after.amount || before.currency !== after.currency) {
    return "changed " + after.title + " " + money_(before.amount, before.currency) + " \u2192 " + money_(after.amount, after.currency);
  }
  if (before.title !== after.title) return "renamed " + before.title + " to " + after.title;
  var changed = [];
  if (before.paidBy !== after.paidBy) changed.push("payer");
  if (!same_(before.split, after.split) || before.splitMode !== after.splitMode || !same_(before.splitVals, after.splitVals)) changed.push("split");
  if (before.day !== after.day) changed.push("day");
  if (before.note !== after.note) changed.push("note");
  // A US dollar line saved with no rate that an edit gave today's rate (#119).
  if (!(Number(before.rate) > 0) && Number(after.rate) > 0 && after.currency === TRIP_CURRENCY_) changed.push("rate");
  return "changed " + after.title + (changed.length ? ": " + changed.join(", ") : "");
}

var STOP_FIELD_LABELS_ = [["detail", "detail"], ["gettingThere", "directions"], ["travelMin", "travel time"], ["fixed", "fixed time"], ["place", "place"], ["signJp", "sign name"], ["booked", "booked"], ["link", "link"], ["photo", "photo"], ["note", "note"], ["lat", "map"], ["lng", "map"], ["tkRef", "ticket"], ["tkName", "ticket"], ["tkPeople", "ticket"], ["tkSeat", "ticket"], ["tkHow", "ticket"], ["tkManage", "ticket"], ["nameJp", "Japanese name"], ["addressJp", "Japanese address"], ["tkLater", "ticket to come"], ["boards", "boarding time"], ["ride", "ride line"], ["hold", "card on file"]];

function stopDiff_(before, after) {
  if (before.title !== after.title) return "renamed " + before.title + " to " + after.title;
  if (before.date !== after.date || before.time !== after.time) {
    return "moved " + after.title + " to " + dayLabel(after.date) + (after.time ? " " + after.time : "");
  }
  var changed = [];
  for (var i = 0; i < STOP_FIELD_LABELS_.length; i++) {
    var label = STOP_FIELD_LABELS_[i][1];
    if (before[STOP_FIELD_LABELS_[i][0]] !== after[STOP_FIELD_LABELS_[i][0]] && changed.indexOf(label) === -1) changed.push(label);
  }
  return "changed " + after.title + (changed.length ? ": " + changed.join(", ") : "");
}

function summarize(action, kind, before, after) {
  // The address itself never goes in a sentence: it stays in the Sheet.
  if (kind === "person") return "changed " + (after || before).name + "\u2019s e-Transfer address";
  // The picture itself never goes in a sentence either, and no pronoun does.
  if (kind === "picture") {
    if (!before || !before.photo) return "set a picture";
    if (!after || !after.photo) return "removed the picture";
    return "changed the picture";
  }
  if (kind === "payment") {
    var pay = after || before;
    var what = pay.from + " \u2192 " + pay.to + " " + money_(pay.cad, HOME_CURRENCY_) + paymentTrip_(pay);
    if (action === "stamp") return "stamped " + what;
    if (action === "unstamp") return "removed the stamp " + what;
    if (action === "restamp") return "put back the stamp " + what;
    return "changed the stamp " + what;
  }
  if (kind === "stop") {
    var stop = after || before;
    if (action === "add") return "added " + stop.title + " to " + dayLabel(stop.date);
    if (action === "delete") return "removed " + stop.title + " from " + dayLabel(stop.date);
    if (action === "restore") return "put back " + stop.title + " on " + dayLabel(stop.date);
    if (before && after) return stopDiff_(before, after);
    return "changed " + stop.title;
  }
  if (kind === "stay") {
    var stayName = (after || before).name;
    if (action === "add") return "added the stay " + stayName;
    if (action === "delete") return "removed the stay " + stayName;
    if (action === "restore") return "put back the stay " + stayName;
    // The booking's four facts are named as a stop's are: "ticket", never their values;
    // the address for forms and the phone by those words (issue 88), never theirs either.
    var stayChanged = [];
    if (before && after) {
      if (STAY_FACTS_.some(function (f) { return (before[f] || "") !== (after[f] || ""); })) stayChanged.push("ticket");
      if ((before.addressEn || "") !== (after.addressEn || "")) stayChanged.push("address for forms");
      if ((before.phone || "") !== (after.phone || "")) stayChanged.push("phone");
      // Self check-in (issue 136): by those words; the entry is a door code, never in a sentence.
      if (!!before.selfCheckin !== !!after.selfCheckin) stayChanged.push("self check-in");
      if ((before.entry || "") !== (after.entry || "")) stayChanged.push("entry");
    }
    return "changed the stay " + stayName + (stayChanged.length ? ": " + stayChanged.join(", ") : "");
  }
  // A paper for the whole trip: its name, never its note or its pictures.
  if (kind === "paper") {
    var paperName = (after || before).title;
    if (action === "add") return "added a paper: " + paperName;
    if (action === "delete") return "removed a paper: " + paperName;
    if (action === "restore") return "put back a paper: " + paperName;
    return "changed a paper: " + paperName;
  }
  // A stamp in the book: the day it is for (a snapshot's `day`), never a place or a drawing.
  if (kind === "stamp") {
    var st = after || before;
    return !st.day ? "stamped the book" : "stamped " + shortDay_(st.day);
  }
  if (kind === "day") return "changed the ticket for " + dayLabel((after || before).date);
  // A ticket picture on a stop: whose it is and the stop's name, never the picture.
  if (kind === "ticket") {
    var tk = after || before;
    // A paper's picture is a picture, not a ticket.
    var thing = cellText_(tk.paper) ? "picture" : "ticket";
    var whose = cellText_(tk.who) ? cellText_(tk.who) + "\u2019s " + thing : "a " + thing;
    var on = cellText_(tk.stopTitle) || (cellText_(tk.stay) ? "a stay" : cellText_(tk.paper) ? "a paper" : "a stop");
    if (action === "remove") return "removed " + whose + " from " + on;
    // Marked a booking or a ticket (setTicketRole): the page and the stop, never the picture.
    if (action === "edit") return (tk.role === "booking" ? "made a booking: " : "made a ticket: ") + "page " + (cellNum_(tk.page) || 1) + ", " + on;
    return "added " + whose + " to " + on;
  }
  // A "Before we go" item: its own text (cut) and names, never a planner value.
  if (kind === "todo") {
    var what = plannerCut_(cellText_((after || before).item), 60);
    if (action === "tick") return "ticked off: " + what;
    var was = before ? cellText_(before.claimedBy) : "";
    if (action === "unclaim") return "handed back: " + what;
    if (action === "claim" && was !== "") return "took over: " + what + ", from " + was;
    if (action === "claim") return "is on: " + what;
    return "changed " + what;
  }
  var item = after || before;
  var tag = item.title + " " + money_(item.amount, item.currency);
  if (action === "add") return "rang up " + tag;
  if (action === "delete") return "deleted " + tag;
  if (action === "restore") return "brought back " + tag;
  if (action === "edit" && before && after) return expenseDiff_(before, after);
  return "changed " + item.title;
}

function undoTarget(entry) {
  if (entry.before) return JSON.parse(JSON.stringify(entry.before));
  var t = JSON.parse(JSON.stringify(entry.after));
  if (entry.kind === "payment") t.removed = true;
  else t.deleted = true;
  return t;
}

function canUndo(entry, allEntries) {
  if (entry.kind === "person") return false;
  // A tick or claim the planner took off (Task 19, R49) is a fact, not a change to undo.
  if (entry.kind === "todo" && entry.action === "takeoff") return false;
  // A note that the planner kept a Booked the app could not record (round 2).
  if (entry.kind === "planner") return false;
  // A link changed from the owner's phone (issue 92): the old key is gone, there is nothing to put back.
  if (entry.kind === "link") return false;
  // A stop changed by the planner's Plan tab (chi#16): the next read would put it back.
  if (entry.kind === "stop" && entry.via === "planner") return false;
  if (entry.undoneBy !== null && entry.undoneBy !== undefined && entry.undoneBy !== "") return false;
  for (var i = 0; i < allEntries.length; i++) {
    var o = allEntries[i];
    if (Number(o.id) > Number(entry.id) && o.kind === entry.kind && String(o.ref) === String(entry.ref)) return false;
  }
  return true;
}

function cellId_(v) {
  if (v === "" || v === undefined || v === null) return null;
  var n = Number(v);
  return isFinite(n) ? n : null;
}

function cellJson_(v) {
  if (v === "" || v === undefined || v === null) return null;
  try { return JSON.parse(String(v)); } catch (e) { return null; }
}

function logShape_(o) {
  return {
    id: Number(o.id),
    at: cellStamp_(o.at),
    who: cellText_(o.who),
    via: o.via === "claude" || o.via === "planner" ? o.via : "app",
    action: cellText_(o.action),
    kind: cellText_(o.kind),
    ref: cellText_(o.ref),
    summary: cellText_(o.summary),
    undoes: cellId_(o.undoes),
    undoneBy: cellId_(o.undone_by),
  };
}

function parseLogRow(o) {
  var e = logShape_(o);
  e.before = cellJson_(o.before);
  e.after = cellJson_(o.after);
  return e;
}

function entryFromRow(o, allRows) {
  var e = logShape_(o);
  e.canUndo = canUndo(e, allRows.map(logShape_));
  return e;
}

// ---- payments from the planner sheet (R39) ----
// The planner is a separate Google Sheet with a Payments tab; what it holds
// is read as untrusted text. These turn its rows into expenses for the app's
// own validation (validateExpense) to check.

// A payment id: up to 20 letters, digits, _ and -, with at least one letter
// and one digit (X7, P005), so a plain word or number is never one (R40).
var PAYMENT_ID_RE_ = /^(?=[^A-Za-z]*[A-Za-z])(?=[^0-9]*[0-9])[A-Za-z0-9][A-Za-z0-9_-]{0,19}$/;
var PLANNER_NEEDS_ = ["payment_id", "payer", "description", "amount", "currency", "amount_cad", "split_between", "split_type", "include_in_split"];
var PLANNER_MAX_ROWS_ = 300;
var PLANNER_KINDS_ = { lodging: "stay", transport: "transport", flight: "transport", food: "food", shopping: "shopping" };

function plannerText_(v) { return v === undefined || v === null ? "" : String(v).trim(); }

// A number, or text such as "CA$1,234.50" or "US$247.50"; null when blank,
// NaN when there but unreadable.
function plannerNum_(v) {
  if (typeof v === "number") return isFinite(v) ? v : NaN;
  if (plannerText_(v) === "") return null;
  if (typeof v !== "string") return NaN;
  var s = v.replace(/(CA|US)\$/gi, "").replace(/[$\s,]/g, "");
  if (s === "") return NaN;
  var n = Number(s);
  return isFinite(n) ? n : NaN;
}

// include_in_split: yes, or a ticked checkbox (true / TRUE).
function plannerYes_(v) {
  var t = plannerText_(v).toLowerCase();
  return v === true || t === "yes" || t === "true";
}

// A blank row, looking only at the table's own columns (the first `width`;
// all of them when width is left out): a cell further right, a note or a
// filled-down checkbox past the header, does not make a row part of the table.
function plannerBlank_(row, width) {
  if (!Array.isArray(row)) return true;
  var cells = typeof width === "number" ? row.slice(0, width) : row;
  return cells.every(function (c) { return plannerText_(c) === ""; });
}

// How many columns a table spans: up to its header row's last named cell.
function headWidth_(head) {
  for (var c = head.length - 1; c >= 0; c--) if (head[c] !== "") return c + 1;
  return 0;
}

// rows: the Payments tab as Sheets hands it back, row 1 the column names
// (null or [] when there is no tab or it is empty).
// -> { payments, problems: [{ id, message, row, what }], missing, capped }:
// row is the sheet's own row number (the first data row is 2) and what a few
// words of that row's description; missing is why the tab can't be read at
// all (else null); capped: more than 300 rows.
function paymentsFromRows(rows) {
  var list = Array.isArray(rows) ? rows : [];
  var none = function (message) { return { payments: [], problems: [], missing: message, capped: false }; };
  if (!list.length) return none("The planner has no Payments tab to read.");
  var head = (Array.isArray(list[0]) ? list[0] : []).map(function (h) { return plannerText_(h).toLowerCase(); });
  for (var i = 0; i < PLANNER_NEEDS_.length; i++) {
    if (head.indexOf(PLANNER_NEEDS_[i]) === -1) return none("The planner’s Payments tab is missing the column " + PLANNER_NEEDS_[i] + ".");
  }
  var width = headWidth_(head);
  var cell = function (row, name) {
    var c = head.indexOf(name);
    return c === -1 ? "" : row[c];
  };
  var payments = [];
  var problems = [];
  var seen = {};
  var read = 0;
  var capped = false;
  for (var r = 1; r < list.length; r++) {
    var row = list[r];
    if (plannerBlank_(row, width)) continue;
    if (read === PLANNER_MAX_ROWS_) {
      capped = true;
      break;
    }
    read++;
    var id = plannerText_(cell(row, "payment_id"));
    var what = plannerWhat_(cell(row, "description"));
    if (!PAYMENT_ID_RE_.test(id)) {
      problems.push({ id: "", message: "That payment’s id isn’t usable.", row: r + 1, what: what });
      continue;
    }
    if (seen[id] === true) {
      problems.push({ id: id, message: "That payment id is in the planner twice.", row: r + 1, what: what });
      continue;
    }
    seen[id] = true;
    payments.push({
      id: id,
      row: r + 1,
      datePaid: plannerText_(cell(row, "date_paid")),
      payer: plannerText_(cell(row, "payer")),
      description: plannerText_(cell(row, "description")),
      category: plannerText_(cell(row, "category")),
      vendor: plannerText_(cell(row, "vendor")),
      bookingRef: plannerText_(cell(row, "booking_ref")),
      amount: plannerNum_(cell(row, "amount")),
      currency: plannerText_(cell(row, "currency")),
      amountCad: plannerNum_(cell(row, "amount_cad")),
      cadExact: plannerText_(cell(row, "cad_is_exact")),
      splitBetween: plannerText_(cell(row, "split_between")).split(",").map(plannerText_).filter(function (s) { return s !== ""; }),
      splitType: plannerText_(cell(row, "split_type")),
      include: plannerYes_(cell(row, "include_in_split")),
    });
  }
  return { payments: payments, problems: problems, missing: null, capped: capped };
}

// A few words of a planner cell for a problem line: spaces collapsed, cut to 60.
function plannerWhat_(v) {
  return plannerCut_(plannerText_(v).replace(/\s+/g, " "), 60);
}

// s cut to max letters: at max - 1, less a trailing part-word, then "…".
function plannerCut_(s, max) {
  if (s.length <= max) return s;
  var t = s.slice(0, max - 1);
  if (s.charAt(max - 1) !== " " && t.charAt(t.length - 1) !== " " && t.lastIndexOf(" ") > 0) t = t.slice(0, t.lastIndexOf(" "));
  return t.replace(/\s+$/, "") + "…";
}

// The person among people that name means, in their own spelling, or null.
function plannerPerson_(name, people) {
  var want = plannerText_(name).toLowerCase();
  for (var i = 0; i < people.length; i++) if (people[i].trim().toLowerCase() === want) return people[i];
  return null;
}

// A currency cell as a code: USD for "USD", "US$" or "US"; CAD for "CAD",
// "CA$", "C$" or "CA"; any other text upper-cased as it is. Any case, spaces
// and dots ignored. A bare "$" is no code: on a US trip it most likely means
// US dollars, so it is not guessed (with no amount_cad: "no usable amount").
function plannerCurrency_(v) {
  var t = plannerText_(v).toUpperCase().replace(/[\s.]/g, "");
  if (t === "USD" || t === "US$" || t === "US") return TRIP_CURRENCY_;
  if (t === "CAD" || t === "CA$" || t === "C$" || t === "CA") return HOME_CURRENCY_;
  return t;
}

// An included payment as the expense fields the planner owns, plus the day
// and kind a new expense starts with. -> { ok, value } | { ok: false, message }
function expenseFromPayment(p, people, dayDates) {
  if (p.splitType.toLowerCase() !== "equal") return fail_("Only payments split equally can be brought in.");
  // A name not on the trip is never repeated back: it is the planner's text.
  var paidBy = plannerPerson_(p.payer, people);
  if (p.payer === "" || paidBy === null) return fail_("The payer isn’t one of the people on this trip.");
  if (!p.splitBetween.length) return fail_("That payment has nobody to split it between.");
  var split = [];
  for (var i = 0; i < p.splitBetween.length; i++) {
    var who = plannerPerson_(p.splitBetween[i], people);
    if (who === null) return fail_("Someone in the split isn’t one of the people on this trip.");
    split.push(who);
  }
  if (p.amountCad !== null && isNaN(p.amountCad)) return fail_("That payment’s CAD amount can’t be read.");
  var charged = plannerCurrency_(p.currency);
  var useCad = p.amountCad > 0;
  var amount, currency;
  if (useCad) {
    amount = round2_(p.amountCad);
    currency = HOME_CURRENCY_;
  } else if ((charged === TRIP_CURRENCY_ || charged === HOME_CURRENCY_) && p.amount > 0) {
    // Both currencies have cents.
    currency = charged;
    amount = round2_(p.amount);
  } else {
    return fail_("That payment has no usable amount.");
  }
  var title = p.description.replace(/\s+/g, " ").trim();
  if (title === "") return fail_("That payment has no description.");

  var day = "pre";
  if (dayDates.indexOf(p.datePaid) !== -1) day = p.datePaid;
  else if (validDay_(p.datePaid) && dayDates.length && p.datePaid > dayDates[0]) day = dayDates[dayDates.length - 1];

  var parts = [p.id, p.vendor, p.bookingRef ? "ref " + p.bookingRef : ""];
  if (useCad && typeof p.amount === "number" && isFinite(p.amount)) {
    if (charged === TRIP_CURRENCY_) parts.push(money_(p.amount, TRIP_CURRENCY_) + " charged");
    else if (charged !== HOME_CURRENCY_ && charged !== "") parts.push(p.amount + " " + p.currency);
  }
  if (useCad && p.cadExact.toLowerCase().indexOf("yes") !== 0) parts.push("CAD amount is an estimate");
  var note = parts.filter(function (x) { return x !== ""; }).join(" · ");

  return {
    ok: true,
    value: {
      title: plannerCut_(title, 80), amount: amount, currency: currency, paidBy: paidBy, split: split, day: day,
      kind: PLANNER_KINDS_[p.category.toLowerCase()] || "activity", note: plannerCut_(note, 200),
    },
  };
}

// The payment an expense was brought in from: its note's first part (before
// " · "), when that is a payment id. Expenses rung up by hand in this format
// are recognised the same way.
function paymentIdOf(note) {
  if (typeof note !== "string") return null;
  var i = note.indexOf(" · ");
  var head = i === -1 ? note : note.slice(0, i);
  return PAYMENT_ID_RE_.test(head) ? head : null;
}

// ---- "Before we go": the planner's Book Now tab (Task 19, R45) ----
// The planner's Book Now tab lists bookings and prep. Its rows are untrusted
// text; these turn them into to-do items and build the one Change Log row a
// tick (or its undo) appends there. Nothing here talks to the planner.

var TODO_NEEDS_ = ["#", "item", "book by", "status"];
var CHANGE_LOG_NEEDS_ = ["#", "tab", "old value", "new value"];
var MONTHS_ = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

// Planner text cut to max characters (never inside a surrogate pair), with "…".
var TODO_ITEM_MAX_ = 300;
var TODO_NOTE_MAX_ = 2000;
var TODO_WHO_MAX_ = 40;
function cutText_(s, max) {
  if (s.length <= max) return s;
  var t = s.slice(0, max - 1);
  if (/[\uD800-\uDBFF]$/.test(t)) t = t.slice(0, -1);
  return t + "…";
}

// A whole number from 0 up, as a number or as text such as "17" or "17.0";
// null for anything else.
function wholeNum_(v) {
  if (typeof v === "number") return isFinite(v) && v >= 0 && v % 1 === 0 ? v : null;
  if (typeof v !== "string") return null;
  var t = v.trim();
  return /^\d+(\.0+)?$/.test(t) ? Number(t) : null;
}

function pad2_(n) { return (n < 10 ? "0" : "") + n; }

// A month's number (1 to 12) from its name or a short form of three letters
// or more ("Dec", "Sept", "December"); 0 when it is none.
function monthNum_(name) {
  var m = name.toLowerCase();
  if (m.length < 3) return 0;
  for (var i = 0; i < MONTHS_.length; i++) if (MONTHS_[i].indexOf(m) === 0) return i + 1;
  return 0;
}

// A Book by cell as "YYYY-MM-DD", or "" when it holds no date this reads.
// Read with dates as the sheet shows them, it arrives as ISO text
// ("2037-12-05"), as month-name text ("Dec 5", "Dec 5, 2037", "5 Dec",
// "5 Dec 2037"; year, when there is none, the trip's) or, when the cell is
// formatted as a number, as Sheets' serial day (days from 1899-12-30).
function bookByDay(v, year) {
  if (typeof v === "number") {
    if (!isFinite(v) || v < 1 || v > 2958465) return "";
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000).toISOString().slice(0, 10);
  }
  if (typeof v !== "string") return "";
  var t = v.trim();
  if (DAY_RE_.test(t)) return realDay_(t) ? t : "";
  var md = /^([A-Za-z]+)\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?$/.exec(t);
  var dm = /^(\d{1,2})\s+([A-Za-z]+)\.?(?:,?\s+(\d{4}))?$/.exec(t);
  var mon, day, y;
  if (md) { mon = monthNum_(md[1]); day = Number(md[2]); y = md[3]; }
  else if (dm) { mon = monthNum_(dm[2]); day = Number(dm[1]); y = dm[3]; }
  else return "";
  y = y ? Number(y) : year;
  if (!mon || typeof y !== "number" || !isFinite(y) || y < 1000 || y > 9999) return "";
  var s = y + "-" + pad2_(mon) + "-" + pad2_(day);
  return realDay_(s) ? s : "";
}

// The first row (index) whose trimmed, lower-cased cells include all of needs, or -1.
function headerAt_(list, needs) {
  for (var r = 0; r < list.length; r++) {
    var head = (Array.isArray(list[r]) ? list[r] : []).map(function (h) { return plannerText_(h).toLowerCase(); });
    if (needs.every(function (n) { return head.indexOf(n) !== -1; })) return r;
  }
  return -1;
}

function headOf_(row) {
  return (Array.isArray(row) ? row : []).map(function (h) { return plannerText_(h).toLowerCase(); });
}

// rows: the Book Now tab as Sheets hands it back from A1 (null or [] when
// there is no tab or it is empty); year: the trip's. The table ends at the
// first fully blank row after an item, or at a row that is the header again
// (a second table below is never read with the first one's columns). Item is
// cut to 300 characters, Notes to 2,000 and Who to 40. Who (#91: who the
// booking waits on, free text) is optional, read by its header wherever it
// is: no Who column, every item's who is "".
// -> { items: [{ id, item, bookBy, status, note, link, row, statusCol, who }],
// problems: [{ id, message, row, what }], missing }: missing is why the tab
// can't be read at all (else null); row is the item's 1-based row in the tab
// (the sheet's own row number) and statusCol the 0-based column of Status,
// for writing back; a problem's what is a few words of its Item.
function todosFromRows(rows, year) {
  var list = Array.isArray(rows) ? rows : [];
  var none = function (message) { return { items: [], problems: [], missing: message }; };
  if (!list.length) return none("The planner has no Book Now tab to read.");
  var h = headerAt_(list, TODO_NEEDS_);
  if (h === -1) return none("The planner’s Book Now tab has no row with the columns #, Item, Book by and Status.");
  var head = headOf_(list[h]);
  var width = headWidth_(head);
  var cell = function (row, name) {
    var c = head.indexOf(name);
    return c === -1 || !Array.isArray(row) ? "" : row[c];
  };
  var items = [];
  var problems = [];
  var seen = {};
  for (var r = h + 1; r < list.length; r++) {
    var row = list[r];
    if (items.length && plannerBlank_(row, width)) break;
    if (headerAt_([row], TODO_NEEDS_) === 0) break;
    var item = cutText_(plannerText_(cell(row, "item")), TODO_ITEM_MAX_);
    if (item === "") continue;
    var num = wholeNum_(cell(row, "#"));
    if (num === null) continue;
    var id = String(num);
    if (seen[id] === true) {
      problems.push({ id: id, message: "That number is in the Book Now tab twice.", row: r + 1, what: plannerWhat_(item) });
      continue;
    }
    seen[id] = true;
    var link = safeUrl(plannerText_(cell(row, "booking link")));
    items.push({
      id: id,
      item: item,
      bookBy: bookByDay(cell(row, "book by"), year),
      status: plannerText_(cell(row, "status")),
      note: cutText_(plannerText_(cell(row, "notes")), TODO_NOTE_MAX_),
      link: /^https:\/\//i.test(link) ? link : "",
      row: r + 1,
      statusCol: head.indexOf("status"),
      who: cutText_(plannerText_(cell(row, "who")), TODO_WHO_MAX_),
    });
  }
  return { items: items, problems: problems, missing: null };
}

// Whether a planner status says booked: it starts with the word (any case).
function isBooked(status) {
  return /^booked\b/i.test(cellText_(status).trim());
}

// A Todos row as the app sees it. Done: the planner says booked, or someone ticked it.
function todoFromRow(o) {
  var tickedBy = cellText_(o.ticked_by);
  var status = cellText_(o.status);
  return {
    id: cellText_(o.id),
    item: cellText_(o.item),
    bookBy: cellDate_(o.book_by),
    status: status,
    note: cellText_(o.note),
    link: safeUrl(cellText_(o.link)),
    claimedBy: cellText_(o.claimed_by),
    tickedBy: tickedBy,
    tickedAt: cellStamp_(o.ticked_at),
    done: isBooked(status) || tickedBy !== "",
    // The tick met a formula in the planner's Status: the planner works it out.
    plannerComputes: tickedBy !== "" && cellText_(o.planner_written) === "formula",
    // Who the planner says it waits on (#91): free text, "" before migrate adds the column.
    who: cellText_(o.who),
  };
}

// ---- the stamp book ----

// Judged in the trip's time at its fixed offset (TRIP_UTC_OFFSET_MS_ above;
// js/stampbook.js does the same). A day stamp is open from 00:00 on its date
// until 03:00 the next day: 27 hours.
var STAMP_OPEN_MS_ = 27 * 3600000;
var STAMP_LATE_MS_ = 48 * 3600000;
var STAMP_AHEAD_MS_ = 5 * 60000;

function shortDay_(date) {
  var s = String(date);
  if (!validDay_(s)) return s;
  var mo = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(s.slice(5, 7)) - 1];
  return mo + " " + Number(s.slice(8, 10));
}

// When a stamp can be pressed, as epoch ms { opens, closes }. A day stamp
// (date YYYY-MM-DD): from 00:00 Chicago time on that date for 27 hours. The
// issue stamp (date ""): from the beginning until the last day stamp closes
// (never, when the book has no day stamps). Any other date: never open.
function stampWindow(def, defs) {
  var date = cellDate_(def && def.date);
  if (date === "") {
    var latest = null;
    var list = Array.isArray(defs) ? defs : [];
    for (var i = 0; i < list.length; i++) {
      var d = cellDate_(list[i] && list[i].date);
      if (d === "" || !validDay_(d)) continue;
      var c = Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) - TRIP_UTC_OFFSET_MS_ + STAMP_OPEN_MS_;
      if (latest === null || c > latest) latest = c;
    }
    return { opens: 0, closes: latest === null ? Infinity : latest };
  }
  if (!validDay_(date)) return { opens: Infinity, closes: -Infinity };
  var opens = Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) - TRIP_UTC_OFFSET_MS_;
  return { opens: opens, closes: opens + STAMP_OPEN_MS_ };
}

// Why a press made at atMs (the phone's time) and received at nowMs is
// refused: "" (it is fine), "future" (the phone's time is ahead of ours by
// more than 5 minutes), "not_open", "closed" (atMs is outside the stamp's
// window) or "late" (it arrived more than 48 hours after it was pressed).
function pressRefusal(def, defs, atMs, nowMs) {
  if (!isFinite(atMs) || !isFinite(nowMs)) return "future";
  if (atMs > nowMs + STAMP_AHEAD_MS_) return "future";
  var w = stampWindow(def, defs);
  if (atMs < w.opens) return "not_open";
  if (atMs >= w.closes) return "closed";
  if (nowMs - atMs > STAMP_LATE_MS_) return "late";
  return "";
}

// A StampDefs row, every column as text.
function stampDefFromRow(o) {
  return {
    id: cellText_(o.id), date: cellDate_(o.date), name_ja: cellText_(o.name_ja), name_en: cellText_(o.name_en),
    place: cellText_(o.place), motif: cellText_(o.motif), ink: cellText_(o.ink), shape: cellText_(o.shape),
  };
}

// A Stamps row as the app sees it ("gone" only on a lifted one).
function stampFromRow(o) {
  var s = { def: cellText_(o.def), who: cellText_(o.who), at: cellStamp_(o.at), seed: cellNum_(o.seed) };
  if (cellText_(o.gone) === "yes") s.gone = true;
  // Pressed with the phone in the place: only this yes is ever kept, never where.
  if (cellText_(o.here) === "yes") s.here = true;
  return s;
}

// What the Log keeps of a press: the stamp, whether it is lifted, and the
// day it is for (so History can say "Jan 5" without reading the definitions).
function stampSnap_(s, day) {
  return { def: s.def, who: s.who, at: s.at, seed: s.seed, gone: s.gone === true, day: day };
}

// A column's A1 letters from its 0-based index: 0 is A, 26 is AA.
function colLetter(i) {
  var s = "";
  for (var n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

// The row to append to the planner's Change Log, from its rows as Sheets
// hands them back from A1 and the values by column name (any case): # is one
// above the largest whole number in that column, or blank when it has none
// (never a guessed 1); a column the log lacks is
// skipped, one this does not fill is left blank. -> { headerRow (1-based),
// firstCol (0-based: the table's first non-empty header cell, which Sheets'
// append writes from), values (first to last non-empty header cell) } | null when there is no tab or no row with #, Tab, Old value and
// New value.
function changeLogRow(rows, fields) {
  var list = Array.isArray(rows) ? rows : [];
  var h = headerAt_(list, CHANGE_LOG_NEEDS_);
  if (h === -1) return null;
  var head = headOf_(list[h]);
  var numCol = head.indexOf("#");
  var max = null;
  for (var r = h + 1; r < list.length; r++) {
    var n = Array.isArray(list[r]) ? wholeNum_(list[r][numCol]) : null;
    if (n !== null && (max === null || n > max)) max = n;
  }
  var named = {};
  Object.keys(fields).forEach(function (k) { named[k.trim().toLowerCase()] = fields[k]; });
  var firstCol = -1, lastCol = headWidth_(head) - 1;
  head.forEach(function (name, c) { if (name !== "" && firstCol === -1) firstCol = c; });
  var values = [];
  for (var c = firstCol; c <= lastCol; c++) {
    var name = head[c];
    if (c === numCol) values.push(max === null ? "" : max + 1);
    else values.push(Object.prototype.hasOwnProperty.call(named, name) ? named[name] : "");
  }
  return { headerRow: h + 1, firstCol: firstCol, values: values };
}

// ---- the real ticket on a stop ----
// The same limits as js/tickets.js (the phone checks them before sending;
// the backend checks them again). A picture is a JPEG or PNG the phone made,
// at most maxSide pixels on its longer side and maxChars base64 characters;
// at most perStop pictures on a stop and perTrip in the whole trip. The
// picture is kept in chunks of at most `chunk` characters, one Sheet cell
// each (a cell holds at most 50,000). Each fact is text up to `fact` letters.
var TICKET_LIMITS = { maxSide: 1500, maxChars: 450000, perStop: 8, perTrip: 120, chunk: 45000, fact: 60 };
var TICKET_FACTS_ = ["tkRef", "tkName", "tkPeople", "tkSeat", "tkHow", "tkManage"];
var STAY_FACTS_ = ["tkRef", "tkName", "tkPeople", "tkRoom"];
var TICKET_MIMES_ = { "image/jpeg": [0xff, 0xd8, 0xff], "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] };
var B64_RE_ = /^[A-Za-z0-9+\/]+={0,2}$/;
var B64_CHARS_ = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var TICKET_BAD_ = "That picture couldn’t be used. Try another.";

// The first n bytes of a base64 string (n at most 9), as numbers.
function b64Head_(s, n) {
  var out = [];
  var bits = 0, acc = 0;
  for (var i = 0; i < s.length && out.length < n; i++) {
    var v = B64_CHARS_.indexOf(s.charAt(i));
    if (v === -1) break;
    acc = (acc << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((acc >> bits) & 0xff);
      acc &= (1 << bits) - 1;
    }
  }
  return out;
}

function wholeIn_(v, lo, hi) {
  return typeof v === "number" && v % 1 === 0 && v >= lo && v <= hi;
}

// A picture as the phone sends it to addTicket: { id, stop, who, seat, page,
// mime, w, h, data }. who is "" (for everyone) or one of the people; data is
// base64 whose first bytes are the mime's signature (so an SVG, or anything
// else named a JPEG, is refused). The size is checked before the base64 is
// read, so a huge one costs nothing.
function validateTicket(input, peopleNames) {
  if (!isObj_(input)) return fail_(TICKET_BAD_);
  if (typeof input.id !== "string" || !ID_RE_.test(input.id)) return fail_("That ticket picture has a bad id.");
  // A picture is on a stop, on a stay (its booking) or on a paper (issue #94):
  // exactly one, each by the id rule.
  var given = function (v) { return v !== undefined && v !== null && v !== ""; };
  var onStop = given(input.stop);
  var onStay = given(input.stay);
  var onPaper = given(input.paper);
  if ((onStop ? 1 : 0) + (onStay ? 1 : 0) + (onPaper ? 1 : 0) !== 1) return fail_("That didn’t say which stop it is for.");
  if (onStop && (typeof input.stop !== "string" || !ID_RE_.test(input.stop))) return fail_("That didn’t say which stop it is for.");
  if (onStay && (typeof input.stay !== "string" || !ID_RE_.test(input.stay))) return fail_("That didn’t say which stop it is for.");
  if (onPaper && (typeof input.paper !== "string" || !PAPER_ID_RE_.test(input.paper))) return fail_("That didn’t say which paper it is for.");
  var who = input.who === undefined || input.who === null ? "" : input.who;
  if (typeof who !== "string" || (who !== "" && peopleNames.indexOf(who) === -1)) return fail_("That person isn’t on this trip.");
  var seat = optText_(input.seat, TICKET_LIMITS.fact, "Keep the seat under " + TICKET_LIMITS.fact + " letters.");
  if (!seat.ok) return seat;
  if (!wholeIn_(input.page, 1, TICKET_LIMITS.perStop)) return fail_(TICKET_BAD_);
  var sig = Object.prototype.hasOwnProperty.call(TICKET_MIMES_, input.mime) ? TICKET_MIMES_[input.mime] : null;
  if (!sig) return fail_("Only a photo, a screenshot or a PDF can be a ticket.");
  if (!wholeIn_(input.w, 1, TICKET_LIMITS.maxSide) || !wholeIn_(input.h, 1, TICKET_LIMITS.maxSide)) return fail_(TICKET_BAD_);
  var data = input.data;
  if (typeof data !== "string" || data === "") return fail_(TICKET_BAD_);
  if (data.length > TICKET_LIMITS.maxChars) return fail_("That picture is too big. Try a smaller one.");
  if (data.length % 4 !== 0 || !B64_RE_.test(data)) return fail_(TICKET_BAD_);
  var head = b64Head_(data, sig.length);
  for (var i = 0; i < sig.length; i++) if (head[i] !== sig[i]) return fail_(TICKET_BAD_);
  // from: the list line it came from (auto-add), or "" for a picture added by hand.
  var from = input.from === undefined || input.from === null ? "" : input.from;
  if (typeof from !== "string" || (from !== "" && !TICKET_FROM_RE_.test(from))) return fail_("That ticket’s line on the list didn’t come through properly.");
  var role = ticketRole_(input.role);
  if (role === null) return fail_(TICKET_ROLE_BAD_);
  // A stay's pictures are its booking already, a paper's are never one: never marked.
  if (onStay || onPaper) role = "";
  return { ok: true, value: { id: input.id, stop: onStop ? input.stop : "", stay: onStay ? input.stay : "", paper: onPaper ? input.paper : "", who: who, seat: seat.value, page: input.page, mime: input.mime, w: input.w, h: input.h, data: data, from: from, role: role } };
}

// A picture's kind: "" a ticket (the default, so nothing is ever demoted
// unasked), "booking" a booking page. undefined, null and "" are a ticket;
// anything else is null (refused).
var TICKET_ROLES_ = ["", "booking"];
var TICKET_ROLE_BAD_ = "That picture’s kind didn’t come through properly.";
function ticketRole_(v) {
  if (v === undefined || v === null) return "";
  return typeof v === "string" && TICKET_ROLES_.indexOf(v) !== -1 ? v : null;
}

// A picture's tie to its line of the planner's Tickets list: letters, digits and ":" only, short.
var TICKET_FROM_RE_ = /^[A-Za-z0-9:]{1,40}$/;

// data cut into the cells it is kept in, in order.
function ticketChunks(data) {
  var out = [];
  for (var i = 0; i < data.length; i += TICKET_LIMITS.chunk) out.push(data.slice(i, i + TICKET_LIMITS.chunk));
  return out;
}

// The picture put back together from its TicketData cells ({ n, data }, any
// order): sorted by n as a number, each of 0 to count - 1 exactly once, and
// size characters in all. null when anything is missing or doubled.
function joinTicketChunks(cells, count, size) {
  if (!wholeIn_(count, 1, 1000)) return null;
  var parts = [];
  for (var i = 0; i < cells.length; i++) {
    var k = Number(cellText_(cells[i].n));
    if (!wholeIn_(k, 0, count - 1) || parts[k] !== undefined) return null;
    parts[k] = cellText_(cells[i].data);
  }
  for (var j = 0; j < count; j++) if (parts[j] === undefined) return null;
  var data = parts.join("");
  return data.length === size ? data : null;
}

// A Tickets row as load and the actions give it (never its data); gone only on a removed one.
function ticketFromRow(o) {
  var t = {
    id: cellText_(o.id), stop: cellText_(o.stop), who: cellText_(o.who), seat: cellText_(o.seat),
    page: cellNum_(o.page), mime: cellText_(o.mime), w: cellNum_(o.w), h: cellNum_(o.h),
    size: cellNum_(o.size), chunks: cellNum_(o.chunks), by: cellText_(o.by), at: cellStamp_(o.at),
  };
  if (cellText_(o.gone) === "yes") t.gone = true;
  if (cellText_(o.planner_id) !== "") t.from = cellText_(o.planner_id);
  // On a stay (its booking): only when the cell is filled, so a stop's picture reads as before.
  if (cellText_(o.stay) !== "") t.stay = cellText_(o.stay);
  // On a paper (issue #94): the same.
  if (cellText_(o.paper) !== "") t.paper = cellText_(o.paper);
  // A booking page (not a ticket): only when marked, so every other picture reads as before.
  // Typed in the Sheet by hand: read trimmed and in any case ("Booking ", review M3).
  if (cellText_(o.role).trim().toLowerCase() === "booking") t.role = "booking";
  return t;
}

// ---- tickets from the planner's list (auto-add) ----
// The owner's phone asks for the planner's Tickets tab and the desk's list of
// the ticket files, compares them with the trip's pictures and, after the
// owner looks, adds what is new through addTicket (js/autoadd.js).

// The columns of the list the phone uses (matching and the stop's facts); the
// rest (file links and notes) never leave the backend.
var LIST_COLS_ = ["ticket_id", "start_date", "start_time", "end_date", "end_time", "type", "title", "provider", "confirmation", "traveler", "ticket_ref", "seat", "holder", "status", "how_to_use", "manage_url"];
var LIST_MAX_ROWS_ = 300;
var LIST_CELL_MAX_ = 200;

// A list date as YYYY-MM-DD: a real date cell (a number), 2037-12-11,
// 2037/12/11, 12/11/2037 (month first, unless the first is over 12), Dec 11,
// Dec 11, 2037, 11 Dec, a weekday in front ("Fri, Dec 11, 2037"); "" for
// anything else. year fills in one with no year.
function listDay(v, year) {
  if (typeof v === "number") return bookByDay(v, year);
  var t = plannerText_(v).replace(/^[A-Za-z]{3,9}\.?,?\s+(?=[A-Za-z0-9])/, function (w) { return monthNum_(w.replace(/[^A-Za-z]/g, "")) ? w : ""; });
  var got = bookByDay(t, year);
  if (got) return got;
  var ymd = /^(\d{4})[\/.](\d{1,2})[\/.](\d{1,2})$/.exec(t);
  var mdy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  var y, m, d;
  if (ymd) { y = Number(ymd[1]); m = Number(ymd[2]); d = Number(ymd[3]); }
  else if (mdy) {
    y = Number(mdy[3]);
    m = Number(mdy[1]);
    d = Number(mdy[2]);
    if (m > 12 && d <= 12) { var x = m; m = d; d = x; }
  } else return "";
  var s = y + "-" + pad2_(m) + "-" + pad2_(d);
  return m >= 1 && m <= 12 && realDay_(s) ? s : "";
}

// A list time as HH:MM (24-hour): a time cell (a fraction of a day, or a date
// and time), 9:30, 09:30, 9:30:00, 9:30 AM, 9:30:00 pm; "" for anything else.
function listTime(v) {
  if (typeof v === "number") {
    if (!isFinite(v) || v < 0) return "";
    var mins = Math.round((v - Math.floor(v)) * 1440) % 1440;
    return pad2_(Math.floor(mins / 60)) + ":" + pad2_(mins % 60);
  }
  var m = /^(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([AaPp])\.?[Mm]\.?$|^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(plannerText_(v));
  if (!m) return "";
  var h = Number(m[1] || m[4]), min = Number(m[2] || m[5]);
  if (m[3]) {
    if (h < 1 || h > 12) return "";
    h = (h % 12) + (/[Pp]/.test(m[3]) ? 12 : 0);
  }
  return h <= 23 && min <= 59 ? pad2_(h) + ":" + pad2_(min) : "";
}

// rows: the planner's Tickets tab as Sheets hands it back from A1 (row 1 the
// column names). -> { rows: [{ ticket_id, start_date, ... }] (only
// LIST_COLS_, each a string, dates and times as above; a ticket_id twice
// keeps its first line), missing } (missing: why it can't be used, else null).
function listRowsFrom(rows, year) {
  var list = Array.isArray(rows) ? rows : [];
  var head = headOf_(list[0]);
  if (head.indexOf("ticket_id") === -1) return { rows: [], missing: "The planner’s Tickets tab has no ticket_id column." };
  if (head.indexOf("start_date") === -1) return { rows: [], missing: "The planner’s Tickets tab has no start_date column." };
  var out = [], seen = {};
  list.slice(1, LIST_MAX_ROWS_ + 1).forEach(function (r) {
    if (!Array.isArray(r)) return;
    var o = {};
    LIST_COLS_.forEach(function (c) {
      var at = head.indexOf(c);
      var v = at === -1 ? "" : r[at];
      if (c === "manage_url") {
        o[c] = safeHttpsUrl(v);
        return;
      }
      var text = c === "start_date" || c === "end_date" ? listDay(v, year) : c === "start_time" || c === "end_time" ? listTime(v) : plannerText_(v).replace(/[\r\n\t]+/g, " ");
      o[c] = text.slice(0, LIST_CELL_MAX_);
    });
    if (o.ticket_id === "" || Object.prototype.hasOwnProperty.call(seen, o.ticket_id)) return;
    seen[o.ticket_id] = true;
    out.push(o);
  });
  return { rows: out, missing: null };
}

var DESK_KINDS_ = ["application/pdf", "image/png", "image/jpeg"];
var DESK_HANDLE_RE_ = /^[0-9a-f]{32}$/;
var DESK_PRINT_RE_ = /^[0-9a-f]{12}$/;
// The most a ticket file from the desk may be (the desk refuses bigger ones).
var DESK_FILE_MAX_ = 4000000;

function planDiffFrom_(d) {
  if (!isObj_(d)) return null;
  var text = function (s) { return typeof s === "string" ? s.trim().slice(0, 120) : null; };
  var timed = function (s) { return typeof s === "string" && TIME_RE_.test(s); };
  var title = text(d.title), app = text(d.app), planner = text(d.planner);
  switch (d.kind) {
    case "time":
      return title && timed(d.app) && timed(d.planner) ? { kind: d.kind, title: title, app: d.app, planner: d.planner } : null;
    case "renamed":
      return timed(d.time) && app && planner ? { kind: d.kind, time: d.time, app: app, planner: planner } : null;
    case "planner":
    case "app":
      return title && (d.time === "" || timed(d.time)) ? { kind: d.kind, time: d.time, title: title } : null;
    case "stay":
      return app !== null && planner !== null ? { kind: d.kind, app: app, planner: planner } : null;
    case "noday":
      return typeof d.appStops === "number" && isFinite(d.appStops) && d.appStops >= 0 && Math.floor(d.appStops) === d.appStops ? { kind: d.kind, appStops: d.appStops } : null;
    default:
      return null;
  }
}

// A stop write's optional was { date, time, title }: the stop as the phone saw
// it when it offered the change (Take from the planner, #157). true: no was,
// the stop still is that, or it already is that with patch laid over it (a
// retry of a write that landed); false: it changed since; null: not that shape.
function stopWasOk(was, cur, patch) {
  if (was === undefined) return true;
  if (!isObj_(was) || ["date", "time", "title"].some(function (k) { return typeof was[k] !== "string"; })) return null;
  var text = function (v) { return v === null || v === undefined ? "" : String(v); };
  var same = function (want) { return ["date", "time", "title"].every(function (k) { return text(cur[k]) === want[k]; }); };
  if (same(was)) return true;
  if (!isObj_(patch)) return false;
  var after = { date: was.date, time: was.time, title: was.title };
  Object.keys(after).forEach(function (k) { if (typeof patch[k] === "string") after[k] = patch[k]; });
  return same(after);
}

// The most differences a day shows; more is how many past them the desk found
// (the phone says "and N more", as the nightly email does).
var PLAN_DIFFS_PER_DAY_ = 12;

// Only the bounded, checked shape of the desk answer crosses into the app.
function planDiffsFrom(answer) {
  if (!isObj_(answer) || answer.ok !== true || !Array.isArray(answer.days) || !Array.isArray(answer.leftOut)) return null;
  var days = [];
  answer.days.slice(0, 60).forEach(function (day) {
    if (!isObj_(day) || !validDay_(day.date) || typeof day.eve !== "boolean" || !Array.isArray(day.diffs)) return;
    days.push({ date: day.date, eve: day.eve, diffs: day.diffs.slice(0, PLAN_DIFFS_PER_DAY_).map(planDiffFrom_).filter(Boolean),
      more: Math.max(0, day.diffs.length - PLAN_DIFFS_PER_DAY_) });
  });
  return { days: days, leftOut: answer.leftOut.slice(0, 60).filter(validDay_) };
}

// The desk's answer to "tickets", checked: [{ h, name, mime, size, print, at }]
// (at most 200, names cut to 120 letters), or null when it is not that shape.
function deskFilesFrom(answer) {
  if (!isObj_(answer) || answer.ok !== true || !Array.isArray(answer.files)) return null;
  var out = [];
  for (var i = 0; i < answer.files.length && out.length < 200; i++) {
    var f = answer.files[i];
    if (!isObj_(f) || typeof f.h !== "string" || !DESK_HANDLE_RE_.test(f.h) || typeof f.print !== "string" || !DESK_PRINT_RE_.test(f.print)) continue;
    if (DESK_KINDS_.indexOf(f.mime) === -1 || typeof f.name !== "string") continue;
    var size = typeof f.size === "number" && isFinite(f.size) && f.size >= 0 ? Math.floor(f.size) : 0;
    out.push({ h: f.h, name: f.name.replace(/[\r\n\t]+/g, " ").trim().slice(0, 120) || "A file", mime: f.mime, size: size, print: f.print, at: typeof f.at === "string" ? f.at.slice(0, 30) : "" });
  }
  return out;
}

// The desk's answer to "ticketFile", checked: { name, mime, data } or null.
function deskFileFrom(answer, handle) {
  if (!isObj_(answer) || answer.ok !== true || answer.h !== handle) return null;
  if (DESK_KINDS_.indexOf(answer.mime) === -1 || typeof answer.data !== "string" || answer.data === "") return null;
  if (answer.data.length > Math.ceil(DESK_FILE_MAX_ / 3) * 4 || answer.data.length % 4 !== 0 || !B64_RE_.test(answer.data)) return null;
  return { name: typeof answer.name === "string" ? answer.name.replace(/[\r\n\t]+/g, " ").trim().slice(0, 120) || "A file" : "A file", mime: answer.mime, data: answer.data };
}

// What the Log keeps of a picture: its row (no data), whether it is removed,
// and the stop's name for the sentence (a stay's name when it is on a stay,
// under the same field, so old entries read as before).
function ticketSnap_(t, stopTitle) {
  var snap = { id: t.id, stop: t.stop, who: t.who, seat: t.seat, page: t.page, mime: t.mime, w: t.w, h: t.h, size: t.size, chunks: t.chunks, by: t.by, at: t.at, gone: t.gone === true, stopTitle: cellText_(stopTitle) };
  if (t.stay) snap.stay = t.stay;
  if (t.paper) snap.paper = t.paper;
  if (t.role === "booking") snap.role = "booking";
  return snap;
}

// ---- the Photo Desk ----
// The pure half of backend/Photos.js. The limits are js/photos.js LIMITS
// (a test holds the two equal): a photo is a JPEG the phone made, at most
// 1080 wide and 1350 tall (what Instagram posts), at most maxChars base64
// characters, kept in chunks of `chunk` (one cell each, at most `chunks`);
// its thumb is a JPEG at most thumbSide on its longer side and thumbChars
// characters (one cell). perFrame live shots per person per frame; perTrip
// live shots and rowsMax index rows in all; perPerson index rows per person
// (removed ones counted); bookRows photos to a data book, `books` data books.
// marksMax rows in the Picks tab (stars and picks, cleared ones counted);
// dumpPicks the owner's picks on frames that are not daily (the dump's 19).
var PHOTO_LIMITS = {
  maxW: 1080, maxH: 1350, maxChars: 360000, chunk: 45000, chunks: 8, thumbSide: 320, thumbChars: 30000,
  perFrame: 3, perTrip: 330, rowsMax: 360, perPerson: 150, bookRows: 40, books: 9,
  thumbsPerCall: 8, fullPerCall: 3, apiPerMinute: 30, marksMax: 2000, dumpPicks: 19,
};
var DESK_PHOTO_BAD_ = "That photo couldn’t be used. Try another.";
var DESK_PHOTO_BIG_ = "That photo is too big even made smaller.";
var DESK_PHOTO_JPEG_ = [0xff, 0xd8, 0xff];

// One base64 JPEG of at most max characters: "" when it is one, else "bad" or "big".
function photoB64Fault_(data, max) {
  if (typeof data !== "string" || data === "") return "bad";
  if (data.length > max) return "big";
  if (data.length % 4 !== 0 || !B64_RE_.test(data)) return "bad";
  var head = b64Head_(data, DESK_PHOTO_JPEG_.length);
  for (var i = 0; i < DESK_PHOTO_JPEG_.length; i++) if (head[i] !== DESK_PHOTO_JPEG_[i]) return "bad";
  return "";
}

// A photo as the phone sends it to addPhoto: { id, frame, w, h, data, thumb }
// (the id is checked before this, by the action). The sizes are checked
// before the base64 is read, so a huge one costs nothing.
function validatePhoto(input) {
  if (!isObj_(input)) return fail_(DESK_PHOTO_BAD_);
  if (!wholeIn_(input.frame, 1, 99)) return fail_(DESK_PHOTO_BAD_);
  if (!wholeIn_(input.w, 1, PHOTO_LIMITS.maxW) || !wholeIn_(input.h, 1, PHOTO_LIMITS.maxH)) return fail_(DESK_PHOTO_BAD_);
  var d = photoB64Fault_(input.data, PHOTO_LIMITS.maxChars);
  if (d) return fail_(d === "big" ? DESK_PHOTO_BIG_ : DESK_PHOTO_BAD_);
  var t = photoB64Fault_(input.thumb, PHOTO_LIMITS.thumbChars);
  if (t) return fail_(t === "big" ? DESK_PHOTO_BIG_ : DESK_PHOTO_BAD_);
  return { ok: true, value: { id: input.id, frame: input.frame, w: input.w, h: input.h, data: input.data, thumb: input.thumb } };
}

// The data book (1 to `books`) the next photo goes in, from how many index rows there are (removed ones too).
function photoBookFor(indexRows) {
  return Math.min(PHOTO_LIMITS.books, 1 + Math.floor(Math.max(0, indexRows) / PHOTO_LIMITS.bookRows));
}

// A data row: the id, then the picture's chunks, padded with "" to 8 cells.
function photoDataRow(id, data) {
  var row = [id];
  for (var i = 0; i < PHOTO_LIMITS.chunks; i++) row.push(data.slice(i * PHOTO_LIMITS.chunk, (i + 1) * PHOTO_LIMITS.chunk));
  return row;
}

// The picture back from a data row's cells (as Values.batchGet hands them
// back): only when cell A is the id and the first `chunks` cells joined are
// `size` characters long; else null.
function photoFromData(cells, id, chunks, size) {
  if (!Array.isArray(cells) || String(cells[0]) !== id) return null;
  if (!wholeIn_(chunks, 1, PHOTO_LIMITS.chunks)) return null;
  var parts = [];
  for (var i = 1; i <= chunks; i++) parts.push(cells[i] === undefined || cells[i] === null ? "" : String(cells[i]));
  var data = parts.join("");
  return data.length === size ? data : null;
}

// The sheet row an append landed on, from its answer (Values.append): only
// when exactly one row was written and its range starts in column A; else null.
function photoAppendedRow(res) {
  var u = res && res.updates;
  if (!u || u.updatedRows !== 1 || typeof u.updatedRange !== "string") return null;
  var m = /!\$?A\$?(\d+)(?::|$)/.exec(u.updatedRange);
  if (!m) return null;
  var row = Number(m[1]);
  return row >= 2 ? row : null;
}

// A cell as text, trimmed ("" for nothing).
function photoText_(v) {
  return v === undefined || v === null ? "" : String(v).trim();
}

// A date cell: "YYYY-MM-DD" typed as text (or a formatted date that starts
// with one), or a date Sheets hands back as a day number; "" otherwise.
function photoDate_(v) {
  if (typeof v === "number" && isFinite(v) && v > 20000 && v < 80000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000).toISOString().slice(0, 10);
  }
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(photoText_(v));
  return m ? m[1] + "-" + m[2] + "-" + m[3] : "";
}

// A time of day: "H:MM" or "HH:MM" typed as text (00:00 to 23:59; a time
// cell read as its formatted string may carry ":SS", dropped), or a
// time-typed cell handed back as a fraction of a day; "HH:MM", else "".
function photoClock_(v) {
  if (typeof v === "number") {
    if (!isFinite(v) || v < 0 || v >= 1) return "";
    var m = Math.round(v * 1440);
    if (m >= 1440) return "";
    var h = Math.floor(m / 60);
    var mm = m % 60;
    return (h < 10 ? "0" : "") + h + ":" + (mm < 10 ? "0" : "") + mm;
  }
  var t = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/.exec(photoText_(v));
  if (!t || Number(t[1]) > 23 || Number(t[2]) > 59) return "";
  return (t[1].length === 1 ? "0" : "") + t[1] + ":" + t[2];
}

// The Frames tab (n | date | daily | line | from | to | stop | cue | tip) as
// rows from row 2: the usable frames, in number order, the first row of a
// number winning. A frame needs a whole number 1 to 99, a date and its words
// (at most 300 letters). The rest is optional, each "" when blank or not
// valid: the window on the frame's date (from and to, kept only together and
// only when to is later than from), the Stops row's id, the minute it is
// called out (cue), and a tip of at most 80 letters. A row of the first four
// columns alone (the tab before migrate) is a frame as before.
function photoFramesFrom(values) {
  var out = [];
  var seen = {};
  (Array.isArray(values) ? values : []).forEach(function (r) {
    if (!Array.isArray(r)) return;
    var n = Number(photoText_(r[0]));
    var date = photoDate_(r[1]);
    var line = photoText_(r[3]);
    if (!wholeIn_(n, 1, 99) || !date || !line || line.length > 300 || seen[n]) return;
    seen[n] = true;
    var from = photoClock_(r[4]);
    var to = photoClock_(r[5]);
    if (!from || !to || to <= from) from = to = "";
    var stop = photoText_(r[6]);
    var tip = photoText_(r[8]);
    out.push({
      n: n, date: date, daily: photoText_(r[2]).toLowerCase() === "yes", line: line,
      from: from, to: to, stop: ID_RE_.test(stop) ? stop : "", cue: photoClock_(r[7]), tip: tip.length > 80 ? "" : tip,
    });
  });
  out.sort(function (a, b) { return a.n - b.n; });
  return out;
}

// The Index tab's columns A to K as rows from row 2 (L, the thumbs, is never
// read with them): { rows, total }. rows: one per photo id, the first row of
// an id winning, ir its sheet row; total: every index row there is.
function photoRowsFrom(values) {
  var list = Array.isArray(values) ? values : [];
  var rows = [];
  var seen = {};
  for (var i = 0; i < list.length; i++) {
    var r = list[i];
    if (!Array.isArray(r)) continue;
    var id = photoText_(r[0]);
    if (!id || seen[id]) continue;
    seen[id] = true;
    rows.push({
      id: id, frame: Number(r[1]), by: photoText_(r[2]), at: photoText_(r[3]), w: Number(r[4]), h: Number(r[5]),
      size: Number(r[6]), chunks: Number(r[7]), book: Number(r[8]), row: Number(r[9]), gone: photoText_(r[10]).toLowerCase() === "yes", ir: i + 2,
    });
  }
  return { rows: rows, total: list.length };
}

// A photo as a phone sees it: never its book, row, size or data.
function photoPublic(r) {
  return { id: r.id, frame: r.frame, by: r.by, at: r.at, w: r.w, h: r.h };
}

// The photos still up, in sheet order, as a phone sees them.
function photosLive(rows) {
  return rows.filter(function (r) { return !r.gone; }).map(photoPublic);
}

// The Picks tab (frame | id | by | kind | at) as rows from row 2, against the
// live index rows (each { id, frame }): { stars, picks, total }. Rows are only
// ever appended, so the last row wins: for a star the last per person and
// frame, for a pick (the owner's) the last per frame. A winner whose id is ""
// (cleared), is not a live shot, or is a shot on another frame counts for
// nothing. stars [{ frame, id, by }] by frame, then person; picks
// [{ frame, id }] by frame; total: every row there is.
function photoMarksFrom(values, liveRows) {
  var list = Array.isArray(values) ? values : [];
  var live = {};
  (Array.isArray(liveRows) ? liveRows : []).forEach(function (r) {
    if (r && typeof r.id === "string") live[r.id] = r;
  });
  var starAt = {};
  var pickAt = {};
  list.forEach(function (r) {
    if (!Array.isArray(r)) return;
    var frame = Number(photoText_(r[0]));
    var id = photoText_(r[1]);
    var by = photoText_(r[2]);
    var kind = photoText_(r[3]);
    if (!wholeIn_(frame, 1, 99)) return;
    if (kind === "star" && by) starAt[by + "\u0000" + frame] = { frame: frame, id: id, by: by };
    else if (kind === "pick") pickAt[frame] = { frame: frame, id: id };
  });
  var holds = function (m) {
    return m.id !== "" && Object.prototype.hasOwnProperty.call(live, m.id) && Number(live[m.id].frame) === m.frame;
  };
  var values_ = function (o) { return Object.keys(o).map(function (k) { return o[k]; }); };
  var stars = values_(starAt).filter(holds);
  stars.sort(function (a, b) { return a.frame - b.frame || (a.by < b.by ? -1 : a.by > b.by ? 1 : 0); });
  var picks = values_(pickAt).filter(holds);
  picks.sort(function (a, b) { return a.frame - b.frame; });
  return { stars: stars, picks: picks, total: list.length };
}

// The Quiet tab (date | from | to | why), typed by hand, as rows from row 2:
// the times nobody is called out. A row needs a date and a window (to later
// than from), its why at most 20 letters; rows that fail are left out, and
// at most the first 60 that pass are kept.
function photoQuietFrom(values) {
  var out = [];
  (Array.isArray(values) ? values : []).forEach(function (r) {
    if (!Array.isArray(r) || out.length >= 60) return;
    var date = photoDate_(r[0]);
    var from = photoClock_(r[1]);
    var to = photoClock_(r[2]);
    var why = photoText_(r[3]);
    if (!date || !from || !to || to <= from || why.length > 20) return;
    out.push({ date: date, from: from, to: to, why: why });
  });
  return out;
}

// Whether the owner may pick a shot on `frame` into the dump: on a daily
// frame always (it chooses that day's cell of the grid), on a frame that has
// a pick already (it is replaced), else while the picks on frames that are
// not daily number fewer than dumpPicks.
function photoPickRoom(frames, picks, frame) {
  var daily = {};
  var plain = {};
  (Array.isArray(frames) ? frames : []).forEach(function (f) {
    if (!f) return;
    if (f.daily) daily[f.n] = true;
    else plain[f.n] = true;
  });
  if (daily[frame]) return true;
  var list = Array.isArray(picks) ? picks : [];
  if (list.some(function (p) { return p.frame === frame; })) return true;
  return list.filter(function (p) { return plain[p.frame]; }).length < PHOTO_LIMITS.dumpPicks;
}

// PHOTO_BOOKS (a JSON array of spreadsheet ids): the ids, in order; [] when
// blank; null when it cannot be read (then nothing is made or used).
function photoBooksFrom(raw) {
  if (raw === null || raw === undefined || raw === "") return [];
  var list;
  try {
    list = JSON.parse(raw);
  } catch (e) {
    return null;
  }
  if (!Array.isArray(list) || list.length > PHOTO_LIMITS.books + 1) return null;
  for (var i = 0; i < list.length; i++) if (typeof list[i] !== "string" || !/^[A-Za-z0-9_-]{20,80}$/.test(list[i])) return null;
  return list;
}

// What Sheets.Spreadsheets.create is given for book i (0 the index book,
// 1 to 9 the data books): its title, and its tabs with their header rows and
// fixed sheet ids (photoTextFormat then makes every cell of them plain text).
var PHOTO_INDEX_COLS_ = ["id", "frame", "by", "at", "w", "h", "size", "chunks", "book", "row", "gone", "thumb"];
var PHOTO_DATA_COLS_ = ["id", "d0", "d1", "d2", "d3", "d4", "d5", "d6", "d7"];
var PHOTO_FRAME_COLS_ = ["n", "date", "daily", "line", "from", "to", "stop", "cue", "tip"];
var PHOTO_PICK_COLS_ = ["frame", "id", "by", "kind", "at"];
var PHOTO_QUIET_COLS_ = ["date", "from", "to", "why"];
// The books' names in Drive: Chicago's own (review I2), never the Japan app's "MAT photo desk".
var PHOTO_TITLE_ = "Wendy’s photo desk";

function photoBookSpec(i) {
  var tab = function (id, title, cols) {
    return {
      properties: { sheetId: id, title: title, gridProperties: { rowCount: 50, columnCount: cols.length, frozenRowCount: 1 } },
      data: [{ startRow: 0, startColumn: 0, rowData: [{ values: cols.map(function (c) { return { userEnteredValue: { stringValue: c } }; }) }] }],
    };
  };
  if (i === 0) {
    return {
      properties: { title: PHOTO_TITLE_ + " index" },
      sheets: [tab(0, "Frames", PHOTO_FRAME_COLS_), tab(1, "Index", PHOTO_INDEX_COLS_), tab(2, "Probe", ["probe", "digits"]), tab(3, "Picks", PHOTO_PICK_COLS_), tab(4, "Quiet", PHOTO_QUIET_COLS_)],
    };
  }
  return { properties: { title: PHOTO_TITLE_ + " " + i }, sheets: [tab(0, "Data", PHOTO_DATA_COLS_)] };
}

// The batchUpdate that makes every cell of book i's tabs plain text.
function photoTextFormat(i) {
  var ids = i === 0 ? [0, 1, 2, 3, 4] : [0];
  return {
    requests: ids.map(function (id) {
      return { repeatCell: { range: { sheetId: id }, cell: { userEnteredFormat: { numberFormat: { type: "TEXT" } } }, fields: "userEnteredFormat.numberFormat" } };
    }),
  };
}

// The self-test's made-up rows (migrate): a data row of an id and eight full
// chunks whose first characters are "+", "/", "=" and digits, and a probe
// row of a full-size thumb and a short all-digit cell. Not a picture.
function photoProbeRows() {
  var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var block = "";
  while (block.length < PHOTO_LIMITS.chunk) block += abc;
  var fill = function (head, n) { return (head + block).slice(0, n); };
  var heads = ["+", "/", "=", "0", "12", "=+", "9/", "/="];
  var data = ["photoprobe0000000001"];
  for (var i = 0; i < PHOTO_LIMITS.chunks; i++) data.push(fill(heads[i], PHOTO_LIMITS.chunk));
  return { data: data, probe: [fill("=0", PHOTO_LIMITS.thumbChars), "0012"] };
}

// What the Log keeps of an item: the item, minus what is read from the row
// each time and never written back (an expense's fromPlanner; a stop's
// fromPlanner, tkFromPlanner and movedFrom, chi#16).
// A stop's hidden (a surprise's notice, for a seeing phone) is dropped too: a belt, it never reaches a Log cell.
var LOG_DROPS_ = { expense: ["fromPlanner"], stop: ["fromPlanner", "tkFromPlanner", "movedFrom", "noteFromPlanner", "hidden"] };
function logSnap_(kind, x) {
  var drop = Object.prototype.hasOwnProperty.call(LOG_DROPS_, kind) ? LOG_DROPS_[kind] : null;
  if (!drop || !x || typeof x !== "object" || !drop.some(function (k) { return k in x; })) return x;
  var out = {};
  Object.keys(x).forEach(function (k) { if (drop.indexOf(k) === -1) out[k] = x[k]; });
  return out;
}

// ---- the plan, led by the planner's Plan tab (chi#16; README, Plan sync) ----
// The planner's Plan tab holds one row per stop: its id, day, time, name,
// booked and fixed. Its rows are untrusted text: these read them, and work
// out (planJobs) what a pull would add, change, put back or take off in the
// Stops tab. Nothing here talks to the planner or the Sheet.

var PLAN_NEEDS_ = ["stop_id", "date", "time", "what"];
var PLAN_MAX_ROWS_ = 200;
// The fields of a stop the planner leads (the API's names; the Sheet's are the same).
var PLAN_LED_ = ["date", "time", "title", "booked", "fixed"];
// The planner's Tickets tab is followed once it has these (stop_id is added there by hand).
var PLAN_TICKET_NEEDS_ = ["ticket_id", "stop_id", "status"];
var PLAN_TICKET_MAX_ROWS_ = 300;
// The most stops one read may take off; more (or more than half) and none are.
var PLAN_MAX_REMOVALS_ = 8;
// The most new stops one read may bring in, unless the planner leads at least
// twice as many once this read's adoptions are in; more and none are.
var PLAN_MAX_ADDS_ = 8;

// A Plan tab day cell as "YYYY-MM-DD", or "". ISO text that is a real day is
// itself, on the trip or not (validateStop judges that); a number is Sheets'
// serial day; month-name text with a year is that day; month-name text with
// no year is read in each of the trip's years, in order, and the first that
// is a trip day wins (else the first answer).
function planDay(v, dayDates) {
  if (typeof v === "number") return bookByDay(v, NaN);
  if (typeof v !== "string") return "";
  var once = bookByDay(v, NaN);
  if (once !== "") return once;
  var years = [];
  (dayDates || []).forEach(function (d) {
    var y = Number(String(d).slice(0, 4));
    if (isFinite(y) && years.indexOf(y) === -1) years.push(y);
  });
  var first = "";
  for (var i = 0; i < years.length; i++) {
    var day = bookByDay(v, years[i]);
    if (day === "") continue;
    if (dayDates.indexOf(day) !== -1) return day;
    if (first === "") first = day;
  }
  return first;
}

// A Plan tab time cell -> { ok: true, value: "HH:MM" or "" } | { ok: false }.
// Blank is no set time. A number is a time cell (a fraction of a day). Text:
// H:MM or HH:MM, seconds dropped, with am or pm in any case, with or without
// a space or dots (7:00 PM is 19:00, 12:15 am is 00:15).
var PLAN_TIME_RE_ = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?(?:\s*([AaPp])\.?\s*[Mm]\.?)?$/;
function planTime(v) {
  if (typeof v === "number" || v instanceof Date) {
    var t = cellTime_(v);
    return t === "" ? { ok: false } : { ok: true, value: t };
  }
  if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) return { ok: true, value: "" };
  if (typeof v !== "string") return { ok: false };
  var m = PLAN_TIME_RE_.exec(v.trim());
  if (!m) return { ok: false };
  var h = Number(m[1]);
  if (m[3]) {
    if (h < 1 || h > 12) return { ok: false };
    var pm = m[3].toLowerCase() === "p";
    h = h % 12 + (pm ? 12 : 0);
  } else if (h > 23) {
    return { ok: false };
  }
  return { ok: true, value: pad2_(h) + ":" + m[2] };
}

// A Plan tab yes/no cell: yes, true, a ticked box, y, x or a tick mark; for
// booked, also text that starts with the word Booked.
function planYes(v, booked) {
  if (plannerYes_(v)) return true;
  var t = plannerText_(v).toLowerCase();
  if (t === "y" || t === "x" || t === "✓") return true;
  return booked === true && isBooked(v);
}

// rows: the Plan tab as Sheets hands it back from A1 (null or [] when there
// is no tab); dayDates: the trip's days.
// -> { stops: [{ id, row, date, time, timeOk, title, booked, fixed }],
// problems: [{ id, message, row, what }], missing, capped, blind, columns }:
// row is the sheet's own row number; missing is why the tab can't be read at
// all (else null); capped: more than 200 rows; blind: a row's id could not be
// read (or the tab was cut), so no stop may be taken off on this read;
// columns: { booked, fixed }, whether the header has each (an absent one
// reads as no here; planJobs leaves the stops' own flags as they are).
function planFromRows(rows, dayDates) {
  var list = Array.isArray(rows) ? rows : [];
  var none = function (message) { return { stops: [], problems: [], missing: message, capped: false, blind: true, columns: { booked: false, fixed: false }, notes: null }; };
  if (!list.length) return none("The planner has no Plan tab to read.");
  var h = headerAt_(list, PLAN_NEEDS_);
  if (h === -1) return none("The planner’s Plan tab has no row with the columns stop_id, date, time and what.");
  var head = headOf_(list[h]);
  var width = headWidth_(head);
  var cell = function (row, name) {
    var c = head.indexOf(name);
    return c === -1 || !Array.isArray(row) ? "" : row[c];
  };
  var stops = [];
  var problems = [];
  var seen = {};
  var read = 0;
  var capped = false;
  // Each stop's notes cell (2026-12-24, R3), scrubbed of private bits (A1);
  // null when the header has no notes column (every note is left as it is).
  var notes = head.indexOf("notes") === -1 ? null : {};
  for (var r = h + 1; r < list.length; r++) {
    var row = list[r];
    // A blank row never ends the table.
    if (plannerBlank_(row, width)) continue;
    if (read === PLAN_MAX_ROWS_) {
      capped = true;
      break;
    }
    read++;
    if (headerAt_([row], PLAN_NEEDS_) === 0) continue;
    var id = plannerText_(cell(row, "stop_id"));
    var what = plannerWhat_(cell(row, "what"));
    // A heading line ("Tue Dec 29"): no id and no day.
    if (id === "" && plannerText_(cell(row, "date")) === "") continue;
    if (id === "") {
      problems.push({ id: "", message: "That row has no id, so it wasn’t brought in.", row: r + 1, what: what });
      continue;
    }
    if (!ID_RE_.test(id)) {
      problems.push({ id: "", message: "That row’s id isn’t usable.", row: r + 1, what: what });
      continue;
    }
    if (seen[id] === true) {
      problems.push({ id: id, message: "That id is in the Plan tab twice.", row: r + 1, what: what });
      continue;
    }
    seen[id] = true;
    if (notes) notes[id] = planScrub(cell(row, "notes"));
    var time = planTime(cell(row, "time"));
    stops.push({
      id: id,
      row: r + 1,
      date: planDay(cell(row, "date"), dayDates),
      time: time.ok ? time.value : "",
      timeOk: time.ok,
      title: plannerText_(cell(row, "what")),
      booked: planYes(cell(row, "booked"), true),
      fixed: planYes(cell(row, "fixed"), false),
    });
  }
  return { stops: stops, problems: problems, missing: null, capped: capped, blind: problems.length > 0 || capped, columns: { booked: head.indexOf("booked") !== -1, fixed: head.indexOf("fixed") !== -1 }, notes: notes };
}


// The different non-blank values, in order.
function planUniq_(values) {
  var out = [];
  values.forEach(function (v) { if (v !== "" && out.indexOf(v) === -1) out.push(v); });
  return out;
}

// The column of the Tickets tab each ticket detail comes from.
var PLAN_TICKET_SOURCES_ = [["tkRef", "confirmation"], ["tkName", "holder"], ["tkPeople", "traveler"], ["tkSeat", "seat"]];

// rows: the planner's Tickets tab as Sheets hands it back from A1; names: the
// people on the trip. Until it has a stop_id column (with ticket_id and
// status) it is not linked, and that is not a problem. While any of the four
// detail columns (confirmation, holder, traveler, seat) is missing it is not
// linked either, with one problem: no detail is changed or let go, so a
// renamed column never blanks or locks one.
// -> { linked, byStop: { [stopId]: { tkRef, tkName, tkPeople, tkSeat } },
// problems, found }: from the rows whose status is active, per stop; found:
// which of the four detail columns the header has. A problem's what is a few
// words of the row's title, never a ticket value.
function planTicketsFromRows(rows, names) {
  var list = Array.isArray(rows) ? rows : [];
  var off = { linked: false, byStop: {}, problems: [], found: [] };
  if (!list.length) return off;
  var h = headerAt_(list, PLAN_TICKET_NEEDS_);
  if (h === -1) return off;
  var head = headOf_(list[h]);
  var found = PLAN_TICKET_SOURCES_.map(function (x) { return x[1]; }).filter(function (c) { return head.indexOf(c) !== -1; });
  var lacking = PLAN_TICKET_SOURCES_.map(function (x) { return x[1]; }).filter(function (c) { return head.indexOf(c) === -1; });
  if (lacking.length) {
    var named = lacking.length === 1 ? lacking[0] : lacking.slice(0, -1).join(", ") + " and " + lacking[lacking.length - 1];
    return { linked: false, byStop: {}, found: found, problems: [{ id: "", message: "The planner’s Tickets tab has no " + named + " column" + (lacking.length === 1 ? "" : "s") + ", so no ticket details were changed.", row: null, what: "" }] };
  }
  var width = headWidth_(head);
  var cell = function (row, name) {
    var c = head.indexOf(name);
    return c === -1 || !Array.isArray(row) ? "" : plannerText_(row[c]);
  };
  var rowsOf = {};
  var order = [];
  var problems = [];
  var read = 0;
  for (var r = h + 1; r < list.length; r++) {
    var row = list[r];
    if (plannerBlank_(row, width)) continue;
    if (read === PLAN_TICKET_MAX_ROWS_) break;
    read++;
    if (headerAt_([row], PLAN_TICKET_NEEDS_) === 0) continue;
    var stop = cell(row, "stop_id");
    if (stop === "" || cell(row, "status").toLowerCase() !== "active") continue;
    if (!ID_RE_.test(stop)) {
      problems.push({ id: "", message: "That ticket row’s stop id isn’t usable.", row: r + 1, what: plannerWhat_(cell(row, "title")) });
      continue;
    }
    if (!Object.prototype.hasOwnProperty.call(rowsOf, stop)) {
      rowsOf[stop] = [];
      order.push(stop);
    }
    rowsOf[stop].push({ ref: cell(row, "confirmation"), holder: cell(row, "holder"), traveler: cell(row, "traveler"), seat: cell(row, "seat") });
  }
  var everyone = (names || []).join(", ");
  var byStop = {};
  order.forEach(function (stop) {
    var got = rowsOf[stop];
    var people = got.map(function (x) { return x.traveler.toLowerCase() === "all" ? everyone : x.traveler; });
    var seated = got.filter(function (x) { return x.seat !== ""; });
    var seats = planUniq_(seated.map(function (x) { return x.seat; }));
    var seat = seats.length === 0 ? "" : seats.length === 1 ? seats[0] : seated.map(function (x) { return (x.traveler + " " + x.seat).trim(); }).join(", ");
    byStop[stop] = {
      tkRef: cutText_(planUniq_(got.map(function (x) { return x.ref; })).join(" / "), TICKET_LIMITS.fact),
      tkName: cutText_(planUniq_(got.map(function (x) { return x.holder; })).join(", "), TICKET_LIMITS.fact),
      tkPeople: cutText_(planUniq_(people).join(", "), TICKET_LIMITS.fact),
      tkSeat: cutText_(seat, TICKET_LIMITS.fact),
    };
  });
  return { linked: true, byStop: byStop, problems: problems, found: found };
}

var PLAN_TICKET_COLS_ = [["tkRef", "tk_ref"], ["tkName", "tk_name"], ["tkPeople", "tk_people"], ["tkSeat", "tk_seat"]];

// What is said of the new stops held with the removals (adds: how many).
function planAddsToo_(adds) {
  if (!adds) return "";
  return adds === 1 ? " Its 1 new stop wasn’t brought in either." : " Its " + adds + " new stops weren’t brought in either.";
}

function planBlind_(n, adds) {
  return (n === 1 ? "1 stop is" : n + " stops are") + " not in the Plan tab, and a row there has no usable id. Nothing was taken off: fix that row first." + planAddsToo_(adds);
}

function planTooMany_(n, adds) {
  return "The Plan tab no longer lists " + n + (n === 1 ? " stop" : " stops") + ". That is too many to take off at once, so none were. If it’s meant, take them off a few at a time." + planAddsToo_(adds);
}

function planAddsTooMany_(n) {
  return "The Plan tab has " + n + " stops the app doesn’t have yet. That is too many to bring in at once, so none were. If it’s meant, add them a few at a time.";
}

// Some fields of a stop, as a fresh object.
function planPick_(s, keys) {
  var o = {};
  keys.forEach(function (k) { o[k] = s[k]; });
  return o;
}

// The planner's five fields of a stop.
function planLed_(s) {
  return { date: s.date, time: s.time, title: s.title, booked: s.booked, fixed: s.fixed };
}

// What a pull would do. read: planFromRows; tix: planTicketsFromRows (or the
// not-linked shape); current: [{ stop, led, tkLed }] for every Stops row with
// an id (stop as stopFromRow reads it; led its fromPlanner, tkLed its
// tkFromPlanner); appStops: whether a phone may add stops of its own.
// -> { adds: [{ id, row, what, value, tk }], edits: [{ id, row, what, cols,
// action, next }], removals: [{ id, what }], same, onlyInApp: [{ id, date,
// time, title }], problems, held, heldAdds }: cols are the Sheet columns an edit
// writes; action "edit", "restore" or "adopt" (only the markers change);
// value is the new stop (validateStop's), tk its ticket facts or null; held
// is how many stops were not taken off because of a guard, heldAdds how
// many new ones were not brought in.
// src (2026-12-24): { itinerary: { date: entries }, places, problems } from
// the Itinerary, Activities and Eats tabs: the pull follows the whole planner
// (planFill): an edit's cols and an add's value carry the note, place and
// the rest, next its PLAN_FILLED_ values (fill), notices its list lines.
// Without src only the five fields are led, as before.
function planJobs(read, tix, current, dayDates, appStops, src) {
  tix = tix || { linked: false, byStop: {}, problems: [] };
  var byId = {};
  current.forEach(function (c) { byId[c.stop.id] = c; });
  var inPlan = {};
  read.stops.forEach(function (p) { inPlan[p.id] = true; });
  var out = { adds: [], edits: [], removals: [], same: 0, onlyInApp: [], problems: read.problems.concat(tix.problems).concat(src && src.problems ? src.problems : []), held: 0, heldAdds: 0, sameNotices: [] };
  var factsOf = function (id) { return tix.linked && Object.prototype.hasOwnProperty.call(tix.byStop, id) ? tix.byStop[id] : null; };
  // A booked or fixed column the header lacks (renamed, deleted): each stop
  // keeps its own flag, and the list says so.
  var absent = ["booked", "fixed"].filter(function (k) { return read.columns && read.columns[k] === false; });
  absent.forEach(function (k) {
    out.problems.push({ id: "", message: "The planner’s Plan tab has no " + k + " column, so every stop’s " + k + " was left as it was.", row: null, what: "" });
  });

  read.stops.forEach(function (p) {
    var c = Object.prototype.hasOwnProperty.call(byId, p.id) ? byId[p.id] : null;
    var what = plannerWhat_(p.title);
    var kept = c ? " Left as it was." : "";
    if (!p.timeOk) {
      out.problems.push({ id: p.id, message: "Use a time like 14:30." + kept, row: p.row, what: what });
      return;
    }
    var want = c ? stopFields_(c.stop) : { id: p.id };
    PLAN_LED_.forEach(function (k) { want[k] = absent.indexOf(k) === -1 ? p[k] : c ? c.stop[k] : false; });
    want.id = p.id;
    var fill = null;
    if (src) {
      var note = read.notes && Object.prototype.hasOwnProperty.call(read.notes, p.id) ? read.notes[p.id] : null;
      fill = planFill({ title: want.title, date: want.date, time: want.time, note: note }, c ? c.stop : null, { entries: (src.itinerary || {})[want.date] || [], places: src.places || [] });
      PLAN_FILLED_.forEach(function (k) { want[k] = fill.fields[k]; });
      fill.problems.forEach(function (m) { out.problems.push({ id: p.id, message: m, row: p.row, what: what }); });
    }
    var v = validateStop(want, dayDates, { planner: true });
    // A field the planner fills that will not pass (a detail or directions
    // too long, often typed by hand into the Sheet) is left as it was on its
    // own; the rest of the stop's changes still come across.
    var skipped = [];
    for (var tries = 0; fill && !v.ok && tries < PLAN_FILLED_.length; tries++) {
      var ks = planSkippable_(v.message);
      if (!ks || ks.some(function (k) { return skipped.indexOf(k) !== -1; })) break;
      out.problems.push({ id: p.id, message: v.message + (c ? " Only that was left as it was." : " Only that was left out."), row: p.row, what: what });
      ks.forEach(function (k) { skipped.push(k); want[k] = c ? c.stop[k] : k === "travelMin" ? 0 : ""; });
      v = validateStop(want, dayDates, { planner: true });
      // The app's own value fails too: blank only for the check, never written.
      if (!v.ok && String(planSkippable_(v.message)) === String(ks)) {
        ks.forEach(function (k) { want[k] = k === "travelMin" ? 0 : ""; });
        v = validateStop(want, dayDates, { planner: true });
      }
    }
    if (!v.ok) {
      out.problems.push({ id: p.id, message: v.message + kept, row: p.row, what: what });
      return;
    }
    if (c) skipped.forEach(function (k) { v.value[k] = c.stop[k]; });
    var f = factsOf(p.id);
    if (!c) {
      out.adds.push({ id: p.id, row: p.row, what: what, value: v.value, tk: f, noteLed: fill ? fill.noteLed : false });
      return;
    }
    var keys = fill ? PLAN_LED_.concat(PLAN_FILLED_) : PLAN_LED_;
    var was = stopToRow(planPick_(c.stop, keys));
    var now = stopToRow(planPick_(v.value, keys));
    var cols = {};
    Object.keys(now).forEach(function (k) { if (!same_(now[k], was[k])) cols[k] = now[k]; });
    if (fill && fill.noteLed !== !!c.stop.noteFromPlanner) cols.note_planner = fill.noteLed ? "yes" : "";
    var edited = Object.keys(cols).some(function (k) { return k !== "note_planner"; });
    if (!c.led) cols.planner = "yes";
    if (c.stop.deleted) cols.deleted_at = "";
    if (v.value.date !== c.stop.date) {
      var directions = c.stop.gettingThere !== "" || c.stop.travelMin > 0;
      if (v.value.date === c.stop.movedFrom) cols.moved_from = "";
      else if (c.stop.movedFrom === "" && directions) cols.moved_from = c.stop.date;
    }
    // The ticket details the Tickets tab leads, once it names stops: when no
    // active row names this stop any more, the details stay and are the app's again.
    if (tix.linked) {
      if (f) {
        PLAN_TICKET_COLS_.forEach(function (tc) {
          if (f[tc[0]] !== c.stop[tc[0]]) {
            cols[tc[1]] = f[tc[0]];
            edited = true;
          }
        });
        if (!c.tkLed) cols.tk_planner = "yes";
      } else if (c.tkLed) {
        cols.tk_planner = "";
      }
    }
    if (Object.keys(cols).length === 0) {
      out.same++;
      // A line for a stop that does not change (its address no longer given) still reaches the list.
      if (fill && fill.notices.length) out.sameNotices.push({ id: p.id, what: what, notices: fill.notices });
      return;
    }
    var action = c.stop.deleted ? "restore" : edited ? "edit" : "adopt";
    var job = { id: p.id, row: p.row, what: what, cols: cols, action: action, next: planLed_(v.value) };
    if (fill) {
      job.fill = planPick_(v.value, PLAN_FILLED_);
      job.notices = fill.notices;
    }
    out.edits.push(job);
  });

  // Stops going and coming are held together: when removals are held (a
  // blind read, or too many), so is every add, said in the same line; and
  // more than PLAN_MAX_ADDS_ new stops, when that is more than half the
  // stops the planner leads after this read's adoptions, are held on their own.
  var gone = current.filter(function (c) { return !c.stop.deleted && !inPlan[c.stop.id] && (c.led || !appStops); });
  var adds = out.adds.length;
  if (read.blind) {
    if (gone.length) {
      out.problems.push({ id: "", message: planBlind_(gone.length, adds), row: null, what: "" });
      out.held = gone.length;
    }
  } else if (gone.length) {
    var base = current.filter(function (c) { return !c.stop.deleted && (appStops ? c.led : true); }).length;
    if (gone.length > PLAN_MAX_REMOVALS_ || gone.length * 2 > base) {
      out.problems.push({ id: "", message: planTooMany_(gone.length, adds), row: null, what: "" });
      out.held = gone.length;
    } else {
      out.removals = gone.map(function (c) { return { id: c.stop.id, what: plannerWhat_(c.stop.title) }; });
    }
  }
  // The stops the planner leads once this read's adoptions are in: the live ones it lists.
  var ledAfter = current.filter(function (c) { return !c.stop.deleted && inPlan[c.stop.id]; }).length;
  if (out.held > 0 || (adds > PLAN_MAX_ADDS_ && adds * 2 > ledAfter)) {
    if (out.held === 0) out.problems.push({ id: "", message: planAddsTooMany_(adds), row: null, what: "" });
    out.heldAdds = adds;
    out.adds = [];
  }
  if (appStops) {
    out.onlyInApp = current.filter(function (c) { return !c.stop.deleted && !c.led && !inPlan[c.stop.id]; }).map(function (c) {
      return { id: c.stop.id, date: c.stop.date, time: c.stop.time, title: c.stop.title };
    });
  }
  return out;
}

// ---- following the whole planner (2026-12-24; rules R1–R6, A1–A3) ----
// Beyond the Plan tab's five fields a pull now takes a stop's note (the Plan
// tab's notes, A2), its place (a street address in the planner, R3) and, for
// what is still empty, its detail, directions and link (the Plan notes first,
// then the Itinerary, Activities and Eats tabs, A3). A stop the planner
// renamed loses what was written for the old name (R2), and a new place
// loses its old pin (R4). Every planner text is scrubbed of confirmation
// numbers, paid amounts and card lines first (A1). Nothing here reads or
// writes anything: the tabs come in as rows.

var TRIP_CITY_ = "Chicago";
// The longest note, detail and directions a pull writes (R6): a phone's own
// edits stay at 300, 120 and 300 (validateStop).
var PLAN_NOTE_MAX_ = 1000;
var PLAN_DETAIL_MAX_ = 120;
var PLAN_THERE_MAX_ = 300;
// The app's own fields a pull may now write (API names), and the column that
// marks a note as the Plan tab's.
var PLAN_FILLED_ = ["note", "place", "detail", "gettingThere", "travelMin", "photo", "lat", "lng", "link"];
// What a rename clears unless the same pull supplies it again (R2).
var PLAN_RENAME_CLEARS_ = ["place", "detail", "gettingThere", "travelMin", "photo", "lat", "lng", "link"];
// How long a "changed in the planner" line stays on the list (Actions.js PLAN_NOTICES).
var PLAN_NOTICE_KEEP_MS_ = 3 * 24 * 3600 * 1000;

// A title as compared for a rename (R2): case, runs of spaces and curly or
// straight quotes do not count.
function planTitleKey(v) {
  return plannerText_(v).toLowerCase().replace(/[\u2018\u2019\u201A\u201B\u2032`]/g, "'").replace(/[\u201C\u201D\u201E\u201F\u2033]/g, "\"").replace(/\s+/g, " ");
}

// Words only, for matching a title against other tabs: letters and digits, one space apart.
function planWords_(v) {
  return planTitleKey(v).replace(/'/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
}

// ---- A1: private bits out ----
// Confirmation, order and reservation numbers (with the brand word before
// them), amounts already paid with their conversions, and card or payment
// sentences. A price still to pay (at the door, at the desk, each, about…)
// stays. The leftover punctuation is tidied.
// A word in any case, as a pattern ("conf" -> "[cC][oO][nN][fF]"), so the
// brand word before it can still be told by its capital letter.
function anyCase_(w) {
  return w.replace(/[a-z]/g, function (c) { return "[" + c + c.toUpperCase() + "]"; });
}
// Reference keywords, and the filler that may stand between one and its number
// (is, number, ID, #, :, =), across a line break too.
var SCRUB_REF_WORDS_ = ["confirmation", "conf", "reservation", "res", "booking", "order", "reference", "ref", "pnr", "record locator", "locator", "ticket number", "ticket no", "ticket", "id"].map(anyCase_).join("|");
var SCRUB_FILLER_ = "(?:\\s*(?:#|:|=|\\b" + ["is", "numbers", "number", "nos", "no", "num", "code", "codes", "id"].map(anyCase_).join("\\b|\\b") + "\\b)\\.?)*";
var SCRUB_REF_HEAD_ = "(?:\\b[A-Z][A-Za-z]+[ \\t]+)?\\b(?:" + SCRUB_REF_WORDS_ + ")\\b\\.?" + SCRUB_FILLER_ + "\\s*";
// Its number: digits in groups ("12 345 678", "37-22837/CH1"), or a code.
var SCRUB_REF_DIGITS_RE_ = new RegExp(SCRUB_REF_HEAD_ + "(\\d[\\d \\-\\/]*\\d(?:\\/[A-Za-z0-9]+)?)(?![\\dA-Za-z])", "g");
var SCRUB_REF_CODE_RE_ = new RegExp(SCRUB_REF_HEAD_ + "([A-Za-z0-9][A-Za-z0-9\\/-]{3,})", "g");
// After these words (plural too) the next word of four letters or more is the
// reference whatever its case ("conf kxjqrt", review round 2), unless it is
// one of SCRUB_STRONG_SKIP_ ("Confirmation email sent").
var SCRUB_STRONG_WORDS_ = ["confirmations", "confirmation", "confs", "conf", "pnrs", "pnr", "record locators", "record locator", "locators", "locator", "ticket numbers", "ticket number", "ticket nos", "ticket no"].map(anyCase_).join("|");
var SCRUB_STRONG_RE_ = new RegExp("(?:\\b[A-Z][A-Za-z]+[ \\t]+)?\\b(?:" + SCRUB_STRONG_WORDS_ + ")\\b\\.?" + SCRUB_FILLER_ + "\\s*([A-Za-z0-9][A-Za-z0-9\\/-]{3,})", "g");
var SCRUB_STRONG_SKIP_ = ["email", "emails", "e-mail", "sent", "pending", "needed", "required", "attached", "below", "above", "here", "from", "with", "when", "will", "came", "comes", "page", "link", "text", "list", "call", "screen", "only"];
// More references after one taken out ("Ticket numbers 1111 and 2222").
var SCRUB_REF_MORE_RE_ = /\u0001(\s*(?:,|&|\/|\band\b|\bor\b)\s*)([A-Za-z0-9][A-Za-z0-9\/-]{3,})/g;
// A reference in a link's query ("?conf=123456").
var SCRUB_REF_PARAM_RE_ = /([?&])(?:conf|confirmation|res|reservation|booking|order|ref|reference|pnr|locator|id|code)[A-Za-z_]*=[^&\s#]*(&?)/gi;
var SCRUB_HASH_RE_ = /(?:\b[A-Z][A-Za-z]+\s+)?#\s*([A-Za-z0-9][A-Za-z0-9\/-]{3,})/g;
var SCRUB_NUM_ = "\\d[\\d,]*(?:\\.\\d+)?";
var SCRUB_CONVERTED_RE_ = new RegExp("(?:(?:\\bUS|\\bCA|\\bC)?\\$\\s?" + SCRUB_NUM_ + "(?:\\s*[-\\u2013]\\s*" + SCRUB_NUM_ + ")?(?:\\s+(?:for|per)\\s+[a-z]+)?\\s*)?\\(\\s*(?:about|approx\\.?|approximately|around|~|\\u2248)?\\s*(?:CA?\\$|CAD\\s?\\$?)\\s?" + SCRUB_NUM_ + "\\s*\\)", "gi");
// Canadian dollars are always a conversion of something paid.
var SCRUB_CAD_RE_ = new RegExp("\\b(?:CA?\\$|CAD\\s?\\$?)\\s?" + SCRUB_NUM_ + "|\\b" + SCRUB_NUM_ + "\\s?(?:CAD|C\\$)(?![A-Za-z])", "g");
// An amount: $, US$, USD, £ or € before the number, or USD, US$, $, dollars… after it.
var SCRUB_AMOUNT_RE_ = new RegExp("(?:\\bUSD\\s?\\$?|(?:\\bUS)?\\$|[\\u00A3\\u20AC])\\s?" + SCRUB_NUM_ + "(?:\\s*[-\\u2013]\\s*" + SCRUB_NUM_ + ")?(?:\\s+(?:for|per)\\s+(?:two|three|four|both|all|us|everyone|[0-9]+))?|\\b" + SCRUB_NUM_ + "\\s?(?:(?:USD|US dollars|dollars|bucks|GBP|EUR|euros?)\\b|(?:US)?\\$(?!\\s?\\d))", "gi");
// A clause (between , ; and the sentence's ends) that says it was paid: when
// it holds any number it goes whole (review round 2). "No deposit" is not paid.
var SCRUB_PAID_RE_ = /\b(?:paid|prepaid|pre-paid|deposit|charged)\b/i;
var SCRUB_NOT_PAID_RE_ = /\bno\s+(?:deposit|prepayment|charge)\b/gi;
// Otherwise a sentence with one of these is a price still to pay: its amounts stay.
var SCRUB_TO_PAY_RE_ = /\b(?:door|desk|counter|each|about|approx\w*|around|cash|on site|onsite|cover|menu|ticket window)\b|~/i;
// A clause with one of these is a fee they may still pay: its amounts stay
// (a cancellation or no-show fee, follow-up after version 17).
// "Per person", "fee" and "late" alone are not enough (review: "US$64 a
// person" or "Booking fee US$12.40" was paid).
var SCRUB_FEE_RE_ = /\b(?:no-show|no show|cancel\w*|penalty|charge if)\b/i;
// A price at the door: with SCRUB_FEE_RE_, the amounts the backstop lets stay.
var SCRUB_DOOR_RE_ = /\b(?:door|desk|counter|ticket window|box office|cover|on site|onsite)\b/i;
// The backstop's words: a reference ("order", "booking" and "reservation"
// only when a number word follows) and a paid word.
var SCRUB_REF_WORD_RE_ = /\b(?:confs?|confirmations?|pnrs?|locators?|ticket (?:numbers?|nos?))\b|\b(?:orders?|bookings?|reservations?)\b(?=\s*(?:numbers?\b|nos?\b|#|ids?\b|codes?\b|refs?\b|references?\b|confirmations?\b|:))/i;
var SCRUB_STRONG_AT_RE_ = /\b(?:confs?|confirmations?|pnrs?|locators?|ticket (?:numbers?|nos?))\b/i;
// An amount that leaves this word just before or after it leaves the clause without its noun.
var SCRUB_DANGLE_BEFORE_RE_ = /(?:^|[\s(])(?:or|and|a|an|the|of|for|at|is|are|was|were|costs?|plus|from|to|with|only|just|extra|by|per|in|be)\s*$/i;
var SCRUB_DANGLE_AFTER_RE_ = /^\s*(?:per|for|a|an|each|plus|or|and)\b|^\s*\//i;
var SCRUB_CARD_RE_ = /\b(?:card on file|credit card|debit card|link card|visa|mastercard|amex|american express|card ending|paid with|charged to|charged on|payment|apple pay|google pay|paypal)\b/i;
// What a removal leaves behind until the sentence is tidied.
var SCRUB_MARK_ = "\u0001";

// A reference's number, if that is what tok is: digits (four or more), a
// code with a digit, or a code in capitals (five letters or more, or with a
// dash). "deep-dish" after "Order" is a word, not a number.
function scrubRefToken_(tok) {
  if (/^[\d \-\/]+$/.test(tok)) return tok.replace(/\D/g, "").length >= 4;
  if (/\d/.test(tok)) return tok.replace(/\D/g, "").length >= 2 || /[A-Z]{2}/.test(tok);
  return tok === tok.toUpperCase() && /[A-Z]/.test(tok) && (tok.length >= 5 || tok.indexOf("-") !== -1);
}

// The sentences of a text: split after . ! or ? and a space; ";" stays inside.
function planSentences_(s) {
  var t = String(s || "").replace(/\s+/g, " ").trim();
  if (t === "") return [];
  return t.replace(/([.!?])\s+(?=\S)/g, "$1\u0000").split("\u0000").map(function (x) { return x.trim(); }).filter(function (x) { return x !== ""; });
}

function planTidy_(s) {
  var t = String(s);
  for (var i = 0; i < 3; i++) {
    t = t.replace(/\(\s*[,;:\-\u2013\u2014\s]*\)/g, "").replace(/\[\s*\]/g, "")
      .replace(/\(\s*[,;:]\s*/g, "(").replace(/\s*[,;:]\s*\)/g, ")")
      .replace(/\s+([,;:.!?)])/g, "$1").replace(/([,;:])(?:\s*[,;:])+/g, "$1")
      .replace(/[,;:]\s*([.!?])/g, "$1").replace(/\(\s+/g, "(")
      .replace(/(^|[.!?]\s)\s*[,;:\-\u2013\u2014]\s*/g, "$1")
      .replace(/[ \t]{2,}/g, " ");
  }
  t = t.replace(/^[\s,;:\-\u2013\u2014]+/, "").replace(/[\s,;:\-\u2013\u2014]+$/, "").trim();
  // Only punctuation left is nothing.
  return /[A-Za-z0-9]/.test(t) ? t : "";
}

function planScrubSentence_(sent) {
  if (SCRUB_CARD_RE_.test(sent)) return "";
  // After conf, confirmation, PNR, locator or ticket number, a code anywhere
  // later in the sentence ("PNR from Air Co is ZZ9PLZ") drops the sentence.
  var strong = sent.search(SCRUB_STRONG_AT_RE_);
  if (strong !== -1 && (sent.slice(strong).match(/[A-Za-z0-9][A-Za-z0-9\/-]{3,}/g) || []).slice(1).some(scrubRefToken_)) return "";
  var t = sent.replace(SCRUB_HASH_RE_, function (m, ref) { return /\d/.test(ref) && ref.replace(/\D/g, "").length >= 4 ? SCRUB_MARK_ : m; });
  t = t.replace(SCRUB_CONVERTED_RE_, SCRUB_MARK_).replace(SCRUB_CAD_RE_, SCRUB_MARK_);
  var toPay = SCRUB_TO_PAY_RE_.test(t);
  var whole = function (c) { return SCRUB_MARK_ + ((c.match(/[.!?]+\s*$/) || [""])[0]); };
  // Clause by clause ("1,200" is not split): a paid clause with a number
  // goes whole, its end mark kept; a fee clause keeps its amounts; elsewhere
  // amounts go unless the sentence is a price still to pay, and a clause an
  // amount leaves without its noun ("no-show per person", one word) goes whole.
  var parts = t.split(/([,;])(?=\s|$)/);
  for (var i = 0; i < parts.length; i += 2) {
    var c = parts[i];
    if (SCRUB_PAID_RE_.test(c.replace(SCRUB_NOT_PAID_RE_, "")) && (/\d/.test(c) || c.indexOf(SCRUB_MARK_) !== -1)) {
      parts[i] = whole(c);
    } else if (!toPay && !SCRUB_FEE_RE_.test(c)) {
      var dangle = false;
      var left = c.replace(SCRUB_AMOUNT_RE_, function (m, off) {
        if (SCRUB_DANGLE_BEFORE_RE_.test(c.slice(0, off)) || SCRUB_DANGLE_AFTER_RE_.test(c.slice(off + m.length))) dangle = true;
        return SCRUB_MARK_;
      });
      if (left !== c && (dangle || left.split(SCRUB_MARK_).join("").split(/\s+/).filter(function (w) { return /[A-Za-z0-9]/.test(w); }).length < 2)) left = whole(c);
      parts[i] = left;
    }
  }
  t = parts.join("");
  // The backstop (follow-up after version 17): a reference or paid word still
  // there with a run of five digits or an amount drops the sentence, unless
  // no reference word is there and every amount left is a fee or door price.
  var rest = t.split(SCRUB_MARK_).join("");
  var refWord = SCRUB_REF_WORD_RE_.test(rest);
  if (refWord || SCRUB_PAID_RE_.test(rest.replace(SCRUB_NOT_PAID_RE_, ""))) {
    var amountOk = function (c) { return !new RegExp(SCRUB_AMOUNT_RE_.source, "i").test(c) || SCRUB_FEE_RE_.test(c) || SCRUB_DOOR_RE_.test(c); };
    var clauses = rest.split(/[,;](?=\s|$)/);
    var amount = clauses.some(function (c) { return new RegExp(SCRUB_AMOUNT_RE_.source, "i").test(c); });
    if (/\d{5,}/.test(rest) || (amount && (refWord || !clauses.every(amountOk)))) return "";
  }
  if (t.indexOf(SCRUB_MARK_) === -1) return planTidy_(t);
  // Something was taken out: what it leaves is tidied, and a lone word left over ("Tickets.") goes too.
  t = planTidy_(t.split(SCRUB_MARK_).join("").replace(/\s*\b(?:is\s+)?on file\b/gi, "")).replace(/^\(([^()]*)\)([.!?]?)$/, "$1$2");
  return t.split(/\s+/).filter(function (w) { return /[A-Za-z0-9]/.test(w); }).length < 2 ? "" : t;
}

// A planner text with its private bits taken out (A1); line breaks kept.
// References go first over the whole text (a number may be on the next line).
function planScrub(v) {
  var text = plannerText_(v);
  if (text === "") return "";
  text = text.replace(SCRUB_REF_PARAM_RE_, function (m, lead, amp) { return lead === "?" ? (amp ? "?" : "") : amp ? "&" : ""; });
  var ref = function (m, tok) { return scrubRefToken_(tok) ? SCRUB_MARK_ : m; };
  text = text.replace(SCRUB_REF_DIGITS_RE_, ref)
    .replace(SCRUB_STRONG_RE_, function (m, tok) { return SCRUB_STRONG_SKIP_.indexOf(tok.toLowerCase()) === -1 ? SCRUB_MARK_ : m; })
    .replace(SCRUB_REF_CODE_RE_, ref);
  for (var more = 0; more < 5; more++) {
    var next = text.replace(SCRUB_REF_MORE_RE_, function (m, sep, tok) { return scrubRefToken_(tok) ? SCRUB_MARK_ : m; });
    if (next === text) break;
    text = next;
  }
  var lines = text.split(/\r?\n/).map(function (line) {
    return planSentences_(line).map(planScrubSentence_).filter(function (x) { return x !== ""; }).join(" ");
  });
  return lines.filter(function (x) { return x !== ""; }).join("\n").trim();
}

// ---- R3: the place ----

// A stop's venue: its title less a leading "Lunch:", "Deep dish #2:" or any
// "Word(s):" and less a trailing " - …" or [tag]; the title when nothing is left.
var PLAN_PREFIX_RE_ = /^[A-Za-z][A-Za-z '\u2019&\/-]*(?:#\s*\d+)?\s*:\s+/;
function planVenue(title) {
  var t = plannerText_(title).replace(/\s*\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
  var v = t.replace(PLAN_PREFIX_RE_, "");
  var dash = v.search(/\s[-\u2013\u2014]\s/);
  if (dash > 0) v = v.slice(0, dash);
  v = v.trim();
  return v || t;
}

// A street address: a number, an optional N/S/E/W, a street name of one to
// three words, an optional St/Ave/Dr/…. A wrong address is worse than none
// (review round 1), so: with no kind of street it must be a Chicago street
// this list knows and a number of three digits or more ("22 N Clark" is a
// bus); a name with a word like Side, Seat, Gate or PM is not a street; an
// address just after from, leave, backup, bus, train or "the hotel" is where
// someone comes from, and one followed by bus, train, line or route is a
// route. With no N/S/E/W the number needs three digits or more, and none
// is taken just after a month, since, over, table and the like ("Dec 31
// State St", "Since 1893 State St"), after not, next to, near and the like,
// or after parking or a garage (review round 2). Of two or more different
// addresses left, the one right after the venue's name, else right after
// "at", wins; with none such, or two, none is taken (planAddressPick_).
var PLAN_STREET_ = "St|Ave|Dr|Blvd|Rd|Pkwy|Pl|Ct|Way|Ln";
var PLAN_ADDRESS_SRC_ = "(^|[^0-9A-Za-z:.$#\\/,\\-])(\\d{1,5})\\s+(?:([NSEW])\\.?\\s+)?((?!(?:" + PLAN_STREET_ + ")\\b)(?:\\d+(?:st|nd|rd|th)|[A-Z][A-Za-z0-9'\u2019\\-]*)(?:\\s+(?!(?:" + PLAN_STREET_ + ")\\b)[A-Z][A-Za-z0-9'\u2019\\-]*){0,2})(?:\\s+(" + PLAN_STREET_ + ")\\b\\.?)?";
var PLAN_ADDR_STOP_ = ["side", "seat", "seats", "gate", "gates", "loop", "entrance", "concourse", "tower", "terminal", "am", "pm", "level", "floor", "exit", "platform", "door", "doors", "row", "section", "lot", "wing", "line", "bus", "route", "suite", "unit", "room"];
var PLAN_ADDR_FROM_RE_ = /(?:\b(?:from|leave|leaving|backup|bus|train|route)\b|\bthe hotel\b)[^.;]*$/i;
var PLAN_ADDR_ROUTE_RE_ = /^\s*(?:bus|train|line|route)\b/i;
var PLAN_ADDR_COUNT_RE_ = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december|since|over|under|table|about|around|almost|nearly|after|before|until|till|by|from|no|number|party|of)\.?\s+$/i;
var PLAN_ADDR_NOT_RE_ = /\b(?:not|next to|near|nearby|across from|opposite|behind|beside|past|instead of)\s+(?:the\s+)?$/i;
var PLAN_ADDR_PARK_RE_ = /\b(?:parking|garage|car park)\b[^.;]*$/i;
// Chicago streets an address with no St/Ave/… may name.
var CHI_STREETS_ = ["michigan", "state", "clark", "dearborn", "wabash", "halsted", "madison", "wacker", "lasalle", "la salle", "lake", "randolph", "washington", "monroe", "adams", "jackson", "van buren", "congress", "harrison", "polk", "taylor", "roosevelt", "cermak", "chicago", "division", "north", "grand", "ohio", "ontario", "erie", "huron", "superior", "illinois", "hubbard", "kinzie", "rush", "wells", "franklin", "clinton", "canal", "jefferson", "desplaines", "des plaines", "morgan", "racine", "ashland", "damen", "western", "california", "milwaukee", "elston", "clybourn", "fullerton", "armitage", "belmont", "diversey", "addison", "irving park", "lawrence", "broadway", "sheridan", "lincoln", "southport", "sedgwick", "larrabee", "orleans", "kingsbury", "green", "peoria", "sangamon", "carpenter", "aberdeen", "may", "fulton", "lake shore", "columbus", "stetson", "wentworth", "archer", "oak", "delaware", "walton", "chestnut", "pearson", "elm", "goethe", "schiller", "burton", "scott", "astor", "dewitt", "fairbanks", "st clair", "streeter", "mcclurg", "cityfront plaza", "cottage grove", "garfield", "pulaski", "cicero", "kedzie", "wolcott", "wood", "paulina", "hermitage", "leavitt", "hoyne", "oakley", "wilton", "wrightwood", "webster", "dickens", "willow", "eugenie", "wieland", "hudson", "cleveland", "mohawk", "cambridge", "kenmore", "sheffield", "seminary", "devon", "hollywood", "foster", "wilson", "montrose", "grace", "waveland", "roscoe", "school", "melrose", "barry", "wellington", "altgeld", "grant", "wisconsin", "concord", "blackhawk", "evergreen", "augusta", "cortez", "iowa", "thomas", "pierce", "wabansia", "bloomingdale", "cortland", "palmer", "ellis", "drexel", "cornell", "hyde park", "stony island", "south shore", "lake park", "museum campus", "solidarity", "waldron", "printers row", "plymouth", "federal", "financial", "upper wacker", "lower wacker"];

// Every acceptable address in s: [{ at, text }].
function planAddresses_(s) {
  var re = new RegExp(PLAN_ADDRESS_SRC_, "g");
  var out = [];
  var m;
  while ((m = re.exec(s)) !== null) {
    var at = m.index + m[1].length;
    re.lastIndex = at + m[2].length;
    var num = m[2], dir = m[3] || "", suffix = m[5] || "";
    var words = m[4].split(/\s+/);
    if (words.some(function (w) { return PLAN_ADDR_STOP_.indexOf(w.toLowerCase()) !== -1; })) continue;
    if (!suffix) {
      // The longest run of its first words that is a known street; the rest is other words.
      var known = 0;
      for (var k = words.length; k > 0 && !known; k--) if (CHI_STREETS_.indexOf(words.slice(0, k).join(" ").toLowerCase().replace(/[\u2019']/g, "")) !== -1) known = k;
      if (!known || num.length < 3 || !dir) continue;
      words = words.slice(0, known);
    }
    if (!dir && num.length < 3) continue;
    var before = s.slice(Math.max(0, at - 40), at);
    if (PLAN_ADDR_COUNT_RE_.test(before) || PLAN_ADDR_NOT_RE_.test(before) || PLAN_ADDR_PARK_RE_.test(before)) continue;
    var text = num + (dir ? " " + dir : "") + " " + words.join(" ") + (suffix ? " " + suffix : "");
    var raw = m[0].slice(m[1].length);
    var last = suffix ? raw.length : raw.indexOf(words[words.length - 1], num.length) + words[words.length - 1].length;
    if (PLAN_ADDR_FROM_RE_.test(s.slice(Math.max(0, at - 40), at))) continue;
    // Followed by bus, train, line or route in the same sentence: a route's name.
    if (!/\.$/.test(raw.slice(0, last)) && PLAN_ADDR_ROUTE_RE_.test(s.slice(at + last))) continue;
    out.push({ at: at, text: text });
  }
  return out;
}

// The stop's street address in a text and whether two different ones made
// it none: { text, two }. title: the stop's, whose venue name an address may
// follow ("Cocoa Nook, 830 N Halsted"). One address (said once or more) is
// taken; of two or more, the one right after the venue's name, else the one
// right after "at"; with no such one, or two such, none (two: true).
function planAddressPick_(text, title) {
  var s = plannerText_(text).replace(/\s+/g, " ");
  var all = [];
  planAddresses_(s).forEach(function (a) {
    if (!all.some(function (b) { return planSameAddress_(a.text, b.text) || planSameAddress_(b.text, a.text); })) all.push(a);
    else all.forEach(function (b) { if (planSameAddress_(a.text, b.text) || planSameAddress_(b.text, a.text)) (b.also = b.also || []).push(a.at); });
  });
  if (!all.length) return { text: "", two: false };
  if (all.length === 1) return { text: all[0].text, two: false };
  var venue = title ? planVenue(title).toLowerCase() : "";
  var low = s.toLowerCase();
  var ats = function (a) { return [a.at].concat(a.also || []); };
  var afterVenue = function (at) {
    if (!venue) return false;
    var i = low.lastIndexOf(venue, at);
    return i !== -1 && /^[\s,:(\u2013\u2014-]*(?:at\s+)?$/i.test(s.slice(i + venue.length, at));
  };
  var afterAt = function (at) { return /\bat\s+$/i.test(s.slice(Math.max(0, at - 4), at)); };
  var pick = function (test) {
    var hit = all.filter(function (a) { return ats(a).some(test); });
    return hit.length === 1 ? hit[0] : hit.length > 1 ? false : null;
  };
  var byVenue = pick(afterVenue);
  if (byVenue) return { text: byVenue.text, two: false };
  var byAt = byVenue === false ? false : pick(afterAt);
  if (byAt) return { text: byAt.text, two: false };
  return { text: "", two: true };
}

// The stop's street address in a text; "" for none, or for two (planAddressPick_).
function planAddress(text, title) {
  return planAddressPick_(text, title).text;
}

// "<venue>, <address>, Chicago", at most 200 letters; "" with no address.
function planPlace(title, address) {
  if (!address) return "";
  var tail = ", " + address + ", " + TRIP_CITY_;
  var venue = planVenue(title);
  if (venue.length + tail.length > 200) venue = plannerCut_(venue, 200 - tail.length);
  return venue + tail;
}

// ---- R3: the Itinerary tab ----
// A grid: a row near the top holds the trip's days ("Dec 26" … "Jan 1"), one
// per column; the rows under it are time bands (column B "12:00 - 14:00\nLunch"),
// each cell lines, many starting "HH:MM ". -> { byDate: { date: [{ time, text }] } }:
// an entry is a line that starts with a time (or the first lines of a cell
// before one, time "") and the lines after it up to the next timed line.
var ITIN_TIME_RE_ = /^(\d{1,2}):([0-5]\d)(?:\s*[-\u2013]\s*\d{1,2}:[0-5]\d)?\s+(.*)$/;
var ITIN_MAX_ROWS_ = 120;
var ITIN_MAX_PER_DAY_ = 80;
function itineraryFromRows(rows, dayDates) {
  var list = Array.isArray(rows) ? rows : [];
  var byDate = {};
  var dateRow = -1;
  var colDate = {};
  for (var r = 0; r < Math.min(list.length, 15) && dateRow === -1; r++) {
    var row = Array.isArray(list[r]) ? list[r] : [];
    var found = {};
    var n = 0;
    for (var c = 1; c < row.length; c++) {
      var t = plannerText_(row[c]);
      if (t === "") continue;
      var d = planDay(row[c], dayDates);
      if (d !== "" && (dayDates || []).indexOf(d) !== -1) {
        found[c] = d;
        n++;
      }
    }
    if (n >= 2) {
      dateRow = r;
      colDate = found;
    }
  }
  if (dateRow === -1) return { byDate: byDate };
  var last = Math.min(list.length, dateRow + 1 + ITIN_MAX_ROWS_);
  for (var b = dateRow + 1; b < last; b++) {
    var band = Array.isArray(list[b]) ? list[b] : [];
    var label = plannerText_(band[1]);
    if (!/\d{1,2}:\d{2}/.test(label) && b < dateRow + 7) continue;
    Object.keys(colDate).forEach(function (col) {
      var date = colDate[col];
      var cellText = plannerText_(band[Number(col)]);
      if (cellText === "") return;
      var out = byDate[date] || (byDate[date] = []);
      var cur = null;
      var push = function () { if (cur && out.length < ITIN_MAX_PER_DAY_) out.push({ time: cur.time, text: cur.lines.join(" ") }); };
      cellText.split(/\r?\n/).forEach(function (raw) {
        var line = raw.replace(/^[\s\u2022\u00B7*\-]+/, "").trim();
        if (line === "") return;
        var m = ITIN_TIME_RE_.exec(line);
        if (m && Number(m[1]) <= 23) {
          push();
          cur = { time: pad2_(Number(m[1])) + ":" + m[2], lines: [line] };
        } else if (cur) {
          cur.lines.push(line);
        } else {
          cur = { time: "", lines: [line] };
        }
      });
      push();
    });
  }
  return { byDate: byDate };
}

// The venue's words that count for a match (three letters or more).
function planVenueWords_(title) {
  var skip = ["the", "and", "for", "with"];
  return planWords_(planVenue(title)).split(" ").filter(function (w) { return w.length >= 3 && skip.indexOf(w) === -1; });
}

// A stop's Itinerary text: the entry at its time, else the entry that best
// matches its title's words. Either way the entry must hold every word of the
// venue (three letters or more): an entry at its time naming another place
// is an older line (a renamed stop), and better blank than wrong.
function itineraryEntry(entries, time, title) {
  var words = planVenueWords_(title);
  var score = function (e) {
    var have = " " + planWords_(e.text) + " ";
    return words.filter(function (w) { return have.indexOf(" " + w + " ") !== -1; }).length;
  };
  var best = null;
  var top = 0;
  (entries || []).forEach(function (e) {
    if (!time || e.time !== time) return;
    var s = score(e);
    if (best === null && s === words.length) {
      best = e;
      top = s;
    }
  });
  if (best) return best.text;
  if (!words.length) return "";
  // At another time (review 3): the venue must lead the entry, right after
  // its time and any "Lunch:" before it, so a line that only mentions it is not it.
  var venue = planWords_(planVenue(title));
  var leads = function (e) {
    var body = plannerText_(e.text).replace(/^\d{1,2}:[0-5]\d(?:\s*[-\u2013]\s*\d{1,2}:[0-5]\d)?\s+/, "").replace(PLAN_PREFIX_RE_, "");
    var w = planWords_(body) + " ";
    return w.indexOf(venue + " ") === 0;
  };
  (entries || []).forEach(function (e) {
    var s = score(e);
    if (best === null && s === words.length && leads(e)) {
      best = e;
      top = s;
    }
  });
  return best ? best.text : "";
}

// An Itinerary entry less its leading time, its title (or venue) and [tags].
function planEntryBody(text, title) {
  var b = plannerText_(text).replace(/\s*\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
  b = b.replace(/^\d{1,2}:[0-5]\d(?:\s*[-\u2013]\s*\d{1,2}:[0-5]\d)?\s+/, "");
  var low = planTitleKey(b);
  if (low.length === b.length) {
    var cands = [plannerText_(title).replace(/\s*\[[^\]]*\]/g, ""), planVenue(title)];
    for (var i = 0; i < cands.length; i++) {
      var c = planTitleKey(cands[i]);
      if (c !== "" && low.indexOf(c) === 0) {
        b = b.slice(c.length);
        break;
      }
    }
  }
  return b.replace(/^[\s,;:\u2013\u2014-]+/, "").trim();
}

// The fields a pull fills that a validateStop message is about, or null.
function planSkippable_(message) {
  var m = {
    "Keep the detail under 120 letters.": ["detail"],
    "Keep the directions under 300 letters.": ["gettingThere"],
    "Keep the note under 300 letters.": ["note"],
    "Keep the place under 200 letters.": ["place"],
    "That map link didn’t come through properly.": ["place"],
    "That link has to start with https://.": ["link"],
    "That photo link has to start with https://.": ["photo"],
    "Minutes to get there must be a whole number from 0 to 600.": ["travelMin"],
  };
  m[COORD_BAD_] = ["lat", "lng"];
  return Object.prototype.hasOwnProperty.call(m, message) ? m[message] : null;
}

// s cut to max at a sentence boundary, else a semicolon, else a word ("…"),
// with no comma, dash or open bracket left at its end; "" when no cut keeps
// three words or more (the field is then left as it was).
function planCutAt_(s, max) {
  var t = String(s || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  var parts = planSentences_(t);
  var out = "";
  for (var i = 0; i < parts.length; i++) {
    var next = out ? out + " " + parts[i] : parts[i];
    if (next.length > max) break;
    out = next;
  }
  if (out) return out;
  var semi = parts[0].split(/;\s*/);
  for (var j = 0; j < semi.length; j++) {
    var more = out ? out + "; " + semi[j] : semi[j];
    if (more.length > max) break;
    out = more;
  }
  if (out) return planTrimEnd_(out);
  var cut = t.slice(0, max - 1);
  if (t.charAt(max - 1) !== " ") cut = cut.lastIndexOf(" ") > 0 ? cut.slice(0, cut.lastIndexOf(" ")) : "";
  var open = cut.lastIndexOf("(");
  if (open > cut.lastIndexOf(")")) cut = cut.slice(0, open);
  cut = planTrimEnd_(cut);
  return cut.split(/\s+/).filter(function (w) { return /[A-Za-z0-9]/.test(w); }).length < 3 ? "" : cut + "\u2026";
}

function planTrimEnd_(s) {
  return String(s).replace(/[\s,;:(\u2013\u2014-]+$/, "");
}

// The detail an Itinerary body gives (≤120).
function planDetail(body) {
  return planCutAt_(body, PLAN_DETAIL_MAX_);
}

// Directions: the sentences of the first text that carries travel words
// (Line, bus, walk, min, train, car, "Leave … by"), ≤300.
// Only words of travel count: a coloured Line or "line to", minutes after a
// number, not "Expect a line" or "Min spend". "Leave for …" is the way to the
// next stop (review), so such a sentence is never this stop's directions.
var PLAN_TRAVEL_RE_ = /\b(?:red|blue|green|brown|orange|pink|purple|yellow) line\b|\bline to\b|\bbus(?:es)?\b|\bwalk(?:s|ing)?\b|\b\d+\s*(?:-\s*\d+\s*)?(?:min|mins|minutes?)\b|\btrains?\b|\bcar\b|\bcab\b|\btaxi\b|\buber\b|\blyft\b|\bcta\b|\bmetra\b|\bleave\b(?! for\b).*\bby\b/i;
var PLAN_ONWARD_RE_ = /\bleave for\b|\bhead (?:to|for|on to)\b/i;
function planDirections(texts) {
  for (var i = 0; i < texts.length; i++) {
    var got = planSentences_(String(texts[i] || "").replace(/\n/g, " ")).filter(function (x) { return PLAN_TRAVEL_RE_.test(x) && !PLAN_ONWARD_RE_.test(x); });
    if (got.length) return planCutAt_(got.join(" "), PLAN_THERE_MAX_);
  }
  return "";
}

// ---- R3: the Activities and Eats tabs ----
// Columns found by name in the header row: the place's name (Activity,
// Place, Restaurant, Name…), Link, Notes and Day. -> [{ name, link, notes, day }].
var PLAN_PLACE_NAMES_ = ["activity", "place", "restaurant", "name", "venue", "spot", "eat", "eats", "where", "what"];
function planPlacesFromRows(rows, dayDates) {
  var list = Array.isArray(rows) ? rows : [];
  var h = -1;
  var col = {};
  for (var r = 0; r < Math.min(list.length, 20) && h === -1; r++) {
    var head = (Array.isArray(list[r]) ? list[r] : []).map(function (x) { return plannerText_(x).toLowerCase().replace(/[?:]/g, "").trim(); });
    var name = -1;
    for (var k = 0; k < PLAN_PLACE_NAMES_.length && name === -1; k++) name = head.indexOf(PLAN_PLACE_NAMES_[k]);
    var link = head.indexOf("link");
    var notes = head.indexOf("notes");
    if (name !== -1 && (link !== -1 || notes !== -1)) {
      h = r;
      col = { name: name, link: link, notes: notes, day: head.indexOf("day") };
    }
  }
  if (h === -1) return [];
  var out = [];
  for (var i = h + 1; i < list.length && out.length < 300; i++) {
    var row = Array.isArray(list[i]) ? list[i] : [];
    var nm = plannerText_(row[col.name]);
    if (nm === "") continue;
    var day = col.day === -1 ? "" : planDay(row[col.day], dayDates);
    out.push({
      name: nm,
      link: col.link === -1 ? "" : safeHttpsUrl(plannerText_(row[col.link])),
      notes: col.notes === -1 ? "" : planScrub(row[col.notes]),
      day: (dayDates || []).indexOf(day) === -1 ? "" : day,
    });
  }
  return out;
}

// The Activities or Eats row of a stop: its name is the venue, or (review 6)
// its name is in the title or the venue in its name and the row names the
// stop's day. A row naming another day is never it. The longest name wins.
function planPlaceFor(places, date, title) {
  var t = " " + planWords_(title) + " ";
  var v = planWords_(planVenue(title));
  var best = null;
  var bestLen = 0;
  (places || []).forEach(function (pl) {
    var n = planWords_(pl.name);
    if (n.length < 3 || (pl.day && pl.day !== date)) return;
    var contained = t.indexOf(" " + n + " ") !== -1 || (v.length >= 3 && (" " + n + " ").indexOf(" " + v + " ") !== -1);
    if (n === v || (contained && pl.day === date)) {
      if (n.length > bestLen) {
        best = pl;
        bestLen = n.length;
      }
    }
  });
  return best;
}

// ---- the rules together ----
// p: { title, date, time, note } as the Plan tab has the stop now (note null
// when the tab has no notes column); cur: the stop as the app has it (null
// for a new one); src: { entries: that day's Itinerary entries, places }.
// -> { fields: the PLAN_FILLED_ values to write, noteLed: whether the note is
// the Plan tab's after this, notices: [{ kind, message }] }.
function planFill(p, cur, src) {
  src = src || {};
  var base = cur || { title: p.title, note: "", place: "", detail: "", gettingThere: "", travelMin: 0, photo: "", lat: "", lng: "", link: "", noteFromPlanner: false };
  var f = {};
  PLAN_FILLED_.forEach(function (k) { f[k] = base[k]; });
  var noteLed = !!base.noteFromPlanner;
  var notices = [];
  var renamed = !!cur && planTitleKey(cur.title) !== planTitleKey(p.title);
  var notes = typeof p.note === "string" ? p.note : null;
  // The Plan tab's own supply (R1): its notes' address and directions.
  var planPick = notes ? planAddressPick_(notes, p.title) : { text: "", two: false };
  var planAddr = planPick.text;
  var planPlaceNow = planPlace(p.title, planAddr);
  var planThere = notes ? planDirections([notes]) : "";
  // The other tabs (A3): only for what is still empty after the Plan tab.
  var itin = itineraryEntry(src.entries || [], p.time, p.title);
  var body = itin ? planScrub(planEntryBody(itin, p.title)) : "";
  var row = planPlaceFor(src.places || [], p.date, p.title);
  var bodyPick = planAddressPick_(body, p.title);
  var rowPick = bodyPick.text || bodyPick.two ? { text: "", two: false } : planAddressPick_(row ? row.notes : "", p.title);
  var otherAddr = planPick.two ? "" : bodyPick.text || rowPick.text;
  var otherPlace = planPlace(p.title, otherAddr);
  // Two addresses and nothing to say which (review round 2): the place is
  // left as it is and the pull's list says so.
  var problems = planPick.two || (!planAddr && (bodyPick.two || rowPick.two)) ? ["Two addresses in the planner for this stop; place not changed."] : [];
  var supplied = { place: planPlaceNow || otherPlace, detail: body ? planDetail(body) : "", gettingThere: planThere || planDirections([body]) };
  if (renamed) {
    var had = ["place", "detail", "gettingThere", "travelMin", "photo"].filter(function (k) { return k === "travelMin" ? f[k] > 0 : f[k] !== ""; });
    var lost = had.filter(function (k) { return !supplied[k]; });
    PLAN_RENAME_CLEARS_.forEach(function (k) { f[k] = k === "travelMin" ? 0 : ""; });
    if (had.length) {
      notices.push({ kind: "renamed", message: "Changed in the planner from " + plannerCut_(plannerText_(cur.title), 45) + " to " + plannerCut_(plannerText_(p.title), 45) + ". " + (lost.length ? "Details and directions were cleared." : "Details and directions now come from the planner.") });
    }
  }
  // The card on file line is never the planner's to write or clear, not even on a rename: a fee
  // still owed must not go silently. The list asks for a look instead.
  if (renamed && cur.hold) notices.push({ kind: "hold", message: "Renamed in the planner. Check its card on file line: it was written for the old name." });
  // A2: the Plan tab's note wins; an empty one clears only a note it gave, or on a rename.
  // A "Meet at:" line of the note now (js/meet.js reads it) stays after the
  // planner's words, unless the stop was renamed (it was the old place's).
  if (notes !== null) {
    var meet = renamed || !cur ? [] : planMeetLines_(base.note).filter(function (l) { return notes.toLowerCase().indexOf(l.toLowerCase()) === -1; });
    var tail = meet.length ? "\n" + meet.join("\n") : "";
    if (notes !== "") {
      f.note = plannerCut_(notes, Math.max(1, PLAN_NOTE_MAX_ - tail.length)) + tail;
      noteLed = true;
    } else if (renamed || noteLed) {
      f.note = meet.join("\n");
      noteLed = false;
    }
  }
  // R1: the Plan tab's address wins; the other tabs only fill an empty place (A3).
  // A place the app has with the same street address already is kept, and its pin (review 4).
  if (planPlaceNow && !(cur && !renamed && planSameAddress_(f.place, planAddr))) f.place = planPlaceNow;
  else if (f.place === "" && otherPlace) f.place = otherPlace;
  // Hand-written detail and directions stay while the title is the same (R3).
  if (f.detail === "" && supplied.detail) f.detail = supplied.detail;
  if (f.gettingThere === "" && supplied.gettingThere) f.gettingThere = supplied.gettingThere;
  if (f.link === "" && row && row.link) f.link = row.link;
  // R4: a new place loses the old pin; directions kept for an old place want a look.
  if (cur && f.place !== cur.place) {
    f.lat = "";
    f.lng = "";
    if (!renamed && cur.place !== "" && ((f.gettingThere !== "" && f.gettingThere === cur.gettingThere) || f.travelMin > 0)) {
      notices.push({ kind: "directions", message: "Its place changed in the planner. Check its directions: they were written for the old place." });
    }
  }
  return { fields: f, noteLed: noteLed, notices: notices, problems: problems };
}

// The "Meet at:" lines of a note, trimmed.
function planMeetLines_(note) {
  return String(note || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return /^meet at:/i.test(l); });
}

// A street address as compared: words only, North/Street and the like short,
// so "302 North Fernwood Street, Chicago, IL 60607" holds "302 N Fernwood St".
function planAddrKey_(s) {
  var t = " " + planWords_(s) + " ";
  [["north", "n"], ["south", "s"], ["east", "e"], ["west", "w"], ["street", "st"], ["avenue", "ave"], ["drive", "dr"], ["boulevard", "blvd"], ["road", "rd"], ["parkway", "pkwy"], ["place", "pl"], ["court", "ct"], ["lane", "ln"]].forEach(function (x) {
    t = t.replace(new RegExp(" " + x[0] + "(?= )", "g"), " " + x[1]);
  });
  return t;
}

// Whether a place already holds this street address (its kind of street may be left out of either).
function planSameAddress_(place, address) {
  if (!place || !address) return false;
  var have = planAddrKey_(place);
  var want = planAddrKey_(address);
  var bare = want.replace(new RegExp(" (?:" + PLAN_STREET_.toLowerCase() + ") $"), " ");
  return have.indexOf(want) !== -1 || have.indexOf(bare) !== -1;
}

// What a pull keeps on the list from earlier pulls (PLAN_NOTICES): the lines
// still within PLAN_NOTICE_KEEP_MS_ of a stop still there, one per stop and
// kind, the newest first. kept, fresh: [{ id, kind, message, what, row, at }];
// live: { id: row } for each live stop the Plan tab lists.
function planNoticesKept(kept, fresh, live, now) {
  var nowMs = Date.parse(now);
  var out = [];
  var seen = {};
  (fresh || []).concat(Array.isArray(kept) ? kept : []).forEach(function (n) {
    if (!n || typeof n !== "object" || typeof n.id !== "string" || typeof n.message !== "string" || typeof n.at !== "string") return;
    var key = n.id + "|" + n.kind;
    if (seen[key] || !Object.prototype.hasOwnProperty.call(live, n.id)) return;
    var at = Date.parse(n.at);
    if (!isFinite(at) || nowMs - at > PLAN_NOTICE_KEEP_MS_) return;
    seen[key] = true;
    out.push({ id: n.id, kind: String(n.kind || ""), message: n.message, what: typeof n.what === "string" ? n.what : "", row: typeof live[n.id] === "number" ? live[n.id] : null, at: n.at });
  });
  return out.slice(0, 20);
}

// The fields of a stop a person can change, as a fresh object (Actions.js
// planFields_ for a stop, which Pure.js cannot reach).
// Kept in step with planKind_("stop").fields (tests/plan-sync.test.cjs checks it).
var STOP_FIELDS_ = ["date", "time", "title", "detail", "gettingThere", "travelMin", "fixed", "place", "signJp", "booked", "link", "photo", "note", "lat", "lng", "tkRef", "tkName", "tkPeople", "tkSeat", "tkHow", "tkManage", "nameJp", "addressJp", "tkLater", "boards", "ride", "hold"];
function stopFields_(s) {
  var out = { id: s.id };
  STOP_FIELDS_.forEach(function (k) { out[k] = s[k]; });
  return out;
}


if (typeof module !== "undefined") {
  module.exports = { TRIP_TZ_, TRIP_UTC_OFFSET_MS_, TRIP_ZONE_WORD_, HOME_CURRENCY_, TRIP_CURRENCY_, HOME_SIGN_, TRIP_SIGN_, TRIP_FIRST_DAY_, TRIP_LAST_DAY_, HOME_TZ_, tripMismatch, rateRounded, plannerCurrency_, PAYMENT_TRIP_MISMATCH_, moneyLines, payRoom, overpays, recentStamp, paidSince, overpayRefusal, OVERPAY_SLACK_CENTS_, TABS, KINDS, isTextColumn, sanitizeCell, unsanitizeCell, rowToObj, objToRow, validateExpense, validatePayment, validatePersonPatch, validateStop, validateStay, validatePaper, PAPER_KINDS, PAPER_LIMITS, paperFromRow, paperToRow, mealFromRow, mealsFromRows, bagFromRow, bagsFromRows, BAGS_MAX_, MEAL_MAX_, MEAL_WHY_MAX_, MEALS_MAX_, validateDayPatch, DAY_PATCH_KEYS, safeUrl, safeHttpsUrl, dayLabel, stopFromRow, stopToRow, stayFromRow, stayToRow, dayFromRow, dayToRow, expenseFromRow, paymentFromRow, personFromRow, cellDate_, cellStamp_, summarize, undoTarget, canUndo, entryFromRow, parseLogRow, expenseToRow, paymentToRow, setupSeedRows, shouldFetchRate, rateSource, sameKey, hexOfBytes, personKeysFrom, personHashes, personKeysReadable, personKeysDamaged, personKeysLost, linkMark, linkHashOk, linkChangesKept, linkSpentFrom, linkSpentWith, LINK_SPENT_MAX_, seenFrom, seenAfter, seenDay, rollFrom, keyHolder, viewerOf, viewerNameOk, viewerTrip, viewerStop, viewerStay, blankSecrets, paymentsFromRows, expenseFromPayment, paymentIdOf, todosFromRows, bookByDay, todoFromRow, isBooked, colLetter, changeLogRow, shortDay_, stampWindow, pressRefusal, stampDefFromRow, stampFromRow, stampSnap_, plannerWhat_, coordsOf_, pointFromLink, metresBetween_, TICKET_LIMITS, validateTicket, ticketChunks, joinTicketChunks, ticketFromRow, ticketSnap_, listDay, listTime, listRowsFrom, planDiffsFrom, stopWasOk, deskFilesFrom, deskFileFrom, LIST_COLS_, ticketRole_, tkLaterOf_, ENTRY_MAX_, PLAN_TABS_, PLAN_LOOK_GAP_MS_, PLAN_LOOK_MOVED_GAP_MS_, planLookDue, planKeptRev, planLookStep, flightNoKey, PHOTO_LIMITS, DESK_PHOTO_BAD_, DESK_PHOTO_BIG_, validatePhoto, photoBookFor, photoDataRow, photoFromData, photoAppendedRow, photoClock_, photoFramesFrom, photoMarksFrom, photoQuietFrom, photoPickRoom, PHOTO_FRAME_COLS_, PHOTO_PICK_COLS_, PHOTO_QUIET_COLS_, photoRowsFrom, photoPublic, photosLive, photoBooksFrom, photoBookSpec, photoTextFormat, photoProbeRows,
    logSnap_, HIDDEN_COLS_, HIDDEN_AT_RE_, hiddenFromRows, hiddenOpen, hiddenSees, hiddenOver, hiddenCover, HOLD_MAX_, hiddenDue, hiddenScrub, planDay, planTime, planYes, planFromRows, planTicketsFromRows, planJobs, stopFields_, planTitleKey, planScrub, planVenue, planAddress, planPlace, itineraryFromRows, itineraryEntry, planEntryBody, planDetail, planDirections, planPlacesFromRows, planPlaceFor, planFill, planNoticesKept, PLAN_FILLED_, PLAN_NOTE_MAX_, PLAN_NOTICE_KEEP_MS_, TRIP_CITY_, STOP_FIELDS_, PLAN_LED_, PLAN_MAX_REMOVALS_, PLAN_MAX_ADDS_, PLAN_TICKET_NEEDS_ };
}
