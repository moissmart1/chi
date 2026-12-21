/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Short lines of Chicago history (look C1, "Sunday Magazine"). Public facts,
// each checked against its source on 2026-12-21; src is never shown in the
// app, it is here so every line can be checked again. A new line goes through
// the same check before it is added. Wording stays inside what the source
// supports ("credited to" for deep dish, "nobody can show" for Burnham).
//
// at: "stop" (inside an opened stop whose name or line name contains one of
// match, lower-cased; first entry wins), or the foot of a screen:
// "days-foot", "money-foot", "tickets-foot", "todo-foot", "todo-empty",
// "extra" (the New Year's Extra), "last-foot" (the "– 30 –" end mark under the
// last stop of the trip, B3). kicker: the small caps line over a filler.
// on: "MM-DD" (a filler for that date only: it wins on it and is never in the
// day-to-day turn).

export const NUGGET_AT = ["stop", "days-foot", "money-foot", "tickets-foot", "todo-foot", "todo-empty", "extra", "last-foot"];

export const NUGGETS = [
  { id: "blueline", at: "stop", match: ["blue line"], text: "The Blue Line has run to O’Hare since 1984, and it runs all night.", src: "https://www.chicago-l.org/stations/ohare.html ; https://www.transitchicago.com/blueline/" },
  { id: "lions", at: "stop", match: ["art institute"], text: "The two bronze lions at the doors are by Edward Kemeys. They went up in 1894.", src: "https://www.artic.edu/artworks/656/lion-one-of-a-pair-south-pedestal" },
  { id: "nighthawks", at: "stop", match: ["nighthawks", "hopper"], text: "The Art Institute bought Nighthawks in 1942, four months after Hopper finished it, for $3,000.", src: "https://www.artic.edu/articles/471/acquiring-nighthawks" },
  { id: "cloudgate", at: "stop", match: ["cloud gate", "the bean", "millennium park"], text: "Cloud Gate is 168 steel plates welded into one. It weighs 110 tons.", src: "https://millenniumparkfoundation.org/art-architecture/cloud-gate/ ; https://www.chicago.gov/city/en/depts/dca/supp_info/chicago_s_publicartcloudgateinmillenniumpark.html" },
  { id: "river", at: "stop", match: ["riverwalk", "chicago river", "river cruise", "architecture cruise", "architecture boat"], text: "The river beside you runs backwards. Engineers turned it around in January 1900.", src: "https://www.asce.org/about-civil-engineering/history-and-heritage/historic-landmarks/reversal-of-the-chicago-river ; https://interactive.wttw.com/node/7085" },
  { id: "picasso", at: "stop", match: ["picasso", "daley plaza"], text: "Picasso was offered $100,000 for it and turned the cheque down. It was his gift to the city.", src: "https://www.chicagohistory.org/picasso50/" },
  { id: "secondcity", at: "stop", match: ["second city"], text: "The Second City opened on Wells Street on December 16, 1959.", src: "https://timeout.com/chicago/comedy/a-brief-history-of-the-second-city ; https://en.wikipedia.org/wiki/The_Second_City" },
  { id: "navypier", at: "stop", match: ["navy pier", "centennial wheel"], text: "Navy Pier opened in 1916 as Municipal Pier. Its wheel is nearly 200 feet; the first one, in 1893, was 264.", src: "https://www.wttw.com/navypier/timeline ; https://www.cbsnews.com/chicago/news/30-years-ago-this-weekend-navy-pier-officially-reopens" },
  { id: "marinacity", at: "stop", match: ["marina city"], text: "Marina City’s towers are 65 storeys. The bottom 19 are a spiral car park.", src: "https://www.architecture.org/online-resources/buildings-of-chicago/marina-city" },
  { id: "watertower", at: "stop", match: ["water tower", "magnificent mile"], text: "The Water Tower stood through the Great Fire of 1871, the fire behind the flag’s second star.", src: "https://webapps1.chicago.gov/landmarksweb/web/districtdetails.htm?disId=23 ; https://en.wikipedia.org/wiki/Chicago_Water_Tower" },
  { id: "tribune", at: "stop", match: ["tribune tower"], text: "About 150 stones from famous buildings are set in Tribune Tower’s walls. Its reporters brought the first ones home.", src: "https://www.architecture.org/online-resources/buildings-of-chicago/tribune-tower ; https://en.wikipedia.org/wiki/Tribune_Tower" },
  { id: "zoo", at: "stop", match: ["lincoln park zoo", "zoolights"], text: "Lincoln Park Zoo dates from 1868. By day it is still free to walk into.", src: "https://en.wikipedia.org/wiki/Lincoln_Park_Zoo ; https://www.lpzoo.org/pressroom/zoolights-2" },
  { id: "zero", at: "days-foot", kicker: "On the grid", text: "State and Madison has been zero for every Chicago address since 1909.", src: "https://www.chipublib.org/blogs/post/not-lost-thank-edward-brennan/ ; https://en.wikipedia.org/wiki/Roads_and_expressways_in_Chicago" },
  { id: "deepdish", at: "money-foot", kicker: "From the kitchen", text: "Deep dish is credited to a kitchen on Ohio Street, in 1943.", src: "https://www.hmdb.org/m.asp?m=166845 ; https://www.nationalgeographic.com/travel/article/story-behind-chicago-deep-dish-pizza" },
  { id: "orchard", at: "tickets-foot", kicker: "At the airport", text: "ORD is short for Orchard Field, the airfield that became O’Hare.", src: "https://en.wikipedia.org/wiki/O%27Hare_International_Airport ; https://luc.edu/eminent-domain/siteessays/bensenvilleil/orchardfieldtooharefield" },
  { id: "ferris", at: "tickets-foot", kicker: "At the fair", text: "The first Ferris wheel turned in Chicago in 1893. A ride cost 50 cents.", src: "https://www.guinnessworldrecords.com/world-records/first-ferris-wheel/" },
  { id: "firstl", at: "todo-foot", kicker: "On the L", text: "The first L train left 39th Street at 7 in the morning on June 6, 1892.", src: "https://www.wbez.org/stories/120-years-ago-chicagos-first-l/3cd19039-42f1-4c15-a1c1-a6345cf57790 ; https://www.chicago-l.org/history/4line.html" },
  { id: "burnham", at: "todo-empty", kicker: "On plans", text: "“Make no little plans.” Chicago pins it on Daniel Burnham, though nobody can show he said it.", src: "https://www.neh.gov/humanities/2009/septemberoctober/feature/taming-the-savage-city" },
  { id: "fair1893", at: "days-foot", kicker: "At the fair", text: "The Art Institute’s building went up for the World’s Fair of 1893. The museum opened in it that December.", src: "https://www.artic.edu/about-us/mission-and-history/history" },
  { id: "canal", at: "days-foot", on: "01-01", kicker: "On the river", text: "On January 2, 1900, the canal opened that turned the river around.", src: "https://en.wikipedia.org/wiki/Chicago_Sanitary_and_Ship_Canal ; https://interactive.wttw.com/node/7085" },
  { id: "thirty", at: "last-foot", kicker: "– 30 –", text: "Reporters ended their copy with 30. Nobody is sure why.", src: "https://en.wikipedia.org/wiki/-30-" },
  { id: "standardtime", at: "extra", kicker: "On the clock", text: "Standard time was agreed in Chicago on October 11, 1883. It is why Toronto is an hour ahead tonight.", src: "https://www.hmdb.org/m.asp?m=47759 ; https://www.chipublib.org/standardtimelarge/" },
];

// The four stars of Chicago's flag, in the flag's order (C1, the four stars at the foot of a screen,
// js/views/filler.js; a true secret: nothing points to them). Never shown: the source, which gives
// the stars in this order:
// https://www.architecture.org/online-resources/architecture-encyclopedia/the-chicago-flag
export const FLAG_STARS = [
  { name: "First star", text: "Fort Dearborn, 1803." },
  { name: "Second star", text: "The Great Fire of 1871." },
  { name: "Third star", text: "The World’s Fair of 1893." },
  { name: "Fourth star", text: "A Century of Progress, 1933." },
];

// The nugget for a stop: the first whose match is found in the stop's name
// or its line's name, lower-cased; null when none matches.
export function stopNugget(stop, lineName = "") {
  const hay = (String((stop && (stop.name || stop.title)) || "") + " " + String(lineName || "")).toLowerCase();
  return NUGGETS.find((n) => n.at === "stop" && n.match.some((m) => hay.includes(m))) || null;
}

// The filler for the foot of a screen: with more than one, the trip day's
// index picks (the same all day, the next one tomorrow). A line kept for a
// date ("on") is used on that date ("YYYY-MM-DD") only, and wins. null when none.
export function footNugget(at, dayIndex = 0, date = "") {
  const md = typeof date === "string" ? date.slice(5) : "";
  const onDay = md ? NUGGETS.find((n) => n.at === at && n.on === md) : null;
  if (onDay) return onDay;
  const list = NUGGETS.filter((n) => n.at === at && !n.on);
  if (!list.length) return null;
  const i = Math.abs(Math.trunc(Number(dayIndex) || 0)) % list.length;
  return list[i];
}
