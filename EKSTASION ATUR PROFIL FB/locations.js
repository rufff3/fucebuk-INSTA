// ================== DAFTAR LOKASI (dipakai popup.js & background.js) ==================
var US_LOCATIONS_BY_STATE = {
  "Alabama": ["Birmingham", "Montgomery", "Mobile", "Huntsville", "Tuscaloosa"],
  "Alaska": ["Anchorage", "Fairbanks", "Juneau"],
  "Arizona": ["Phoenix", "Tucson", "Mesa", "Scottsdale", "Chandler", "Tempe"],
  "Arkansas": ["Little Rock", "Fayetteville", "Fort Smith"],
  "California": ["Los Angeles", "San Diego", "San Jose", "San Francisco", "Fresno", "Sacramento", "Oakland", "Long Beach", "Anaheim", "Bakersfield", "Riverside", "Santa Monica"],
  "Colorado": ["Denver", "Colorado Springs", "Aurora", "Boulder", "Fort Collins"],
  "Connecticut": ["Bridgeport", "New Haven", "Hartford", "Stamford"],
  "Delaware": ["Wilmington", "Dover", "Newark"],
  "District of Columbia": ["Washington"],
  "Florida": ["Jacksonville", "Miami", "Tampa", "Orlando", "St. Petersburg", "Tallahassee", "Fort Lauderdale", "Hialeah"],
  "Georgia": ["Atlanta", "Savannah", "Augusta", "Columbus", "Macon"],
  "Hawaii": ["Honolulu", "Hilo", "Kailua"],
  "Idaho": ["Boise", "Meridian", "Idaho Falls"],
  "Illinois": ["Chicago", "Aurora", "Naperville", "Springfield", "Rockford", "Peoria"],
  "Indiana": ["Indianapolis", "Fort Wayne", "Evansville", "South Bend"],
  "Iowa": ["Des Moines", "Cedar Rapids", "Davenport"],
  "Kansas": ["Wichita", "Overland Park", "Kansas City", "Topeka"],
  "Kentucky": ["Louisville", "Lexington", "Bowling Green"],
  "Louisiana": ["New Orleans", "Baton Rouge", "Shreveport", "Lafayette"],
  "Maine": ["Portland", "Bangor", "Augusta"],
  "Maryland": ["Baltimore", "Annapolis", "Rockville", "Frederick"],
  "Massachusetts": ["Boston", "Worcester", "Springfield", "Cambridge", "Lowell"],
  "Michigan": ["Detroit", "Grand Rapids", "Ann Arbor", "Lansing", "Flint"],
  "Minnesota": ["Minneapolis", "Saint Paul", "Rochester", "Duluth"],
  "Mississippi": ["Jackson", "Gulfport", "Biloxi"],
  "Missouri": ["Kansas City", "Saint Louis", "Springfield", "Columbia"],
  "Montana": ["Billings", "Missoula", "Bozeman"],
  "Nebraska": ["Omaha", "Lincoln", "Bellevue"],
  "Nevada": ["Las Vegas", "Reno", "Henderson"],
  "New Hampshire": ["Manchester", "Nashua", "Concord"],
  "New Jersey": ["Newark", "Jersey City", "Paterson", "Trenton", "Atlantic City"],
  "New Mexico": ["Albuquerque", "Santa Fe", "Las Cruces"],
  "New York": ["New York", "Buffalo", "Rochester", "Albany", "Syracuse", "Brooklyn", "Queens"],
  "North Carolina": ["Charlotte", "Raleigh", "Greensboro", "Durham", "Asheville"],
  "North Dakota": ["Fargo", "Bismarck", "Grand Forks"],
  "Ohio": ["Columbus", "Cleveland", "Cincinnati", "Toledo", "Akron", "Dayton"],
  "Oklahoma": ["Oklahoma City", "Tulsa", "Norman"],
  "Oregon": ["Portland", "Salem", "Eugene", "Bend"],
  "Pennsylvania": ["Philadelphia", "Pittsburgh", "Harrisburg", "Allentown", "Erie"],
  "Rhode Island": ["Providence", "Warwick", "Newport"],
  "South Carolina": ["Charleston", "Columbia", "Greenville", "Myrtle Beach"],
  "South Dakota": ["Sioux Falls", "Rapid City", "Pierre"],
  "Tennessee": ["Nashville", "Memphis", "Knoxville", "Chattanooga"],
  "Texas": ["Houston", "San Antonio", "Dallas", "Austin", "Fort Worth", "El Paso", "Arlington", "Plano", "Corpus Christi"],
  "Utah": ["Salt Lake City", "Provo", "Ogden", "St. George"],
  "Vermont": ["Burlington", "Montpelier", "Rutland"],
  "Virginia": ["Virginia Beach", "Richmond", "Norfolk", "Arlington", "Alexandria"],
  "Washington": ["Seattle", "Spokane", "Tacoma", "Vancouver", "Bellevue"],
  "West Virginia": ["Charleston", "Huntington", "Morgantown"],
  "Wisconsin": ["Milwaukee", "Madison", "Green Bay"],
  "Wyoming": ["Cheyenne", "Casper", "Laramie"]
};

function buildBaseLocations() {
  const list = [];
  Object.keys(US_LOCATIONS_BY_STATE).forEach((state) => {
    US_LOCATIONS_BY_STATE[state].forEach((city) => {
      list.push(state === "District of Columbia" ? "Washington, District of Columbia" : city + ", " + state);
    });
  });
  return list;
}
