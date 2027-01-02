export const PASS_SCORE = 8;
export const EXAM_DURATION_SEC = 15 * 60;

export const EXAM_QUESTIONS = [
  { id: 1, q: "What is the standard maximum speed limit for aircraft flying below 10,000 feet MSL in most airspace?", options: ["250 mph", "250 knots", "240 knots", "250 km/h"], answer: 1 },
  { id: 2, q: "Which lights are turned on right before engine start and remain on until the engines are completely shut down?", options: ["Navigation lights", "Strobe lights", "Anti-collision beacon lights", "Taxi lights"], answer: 2 },
  { id: 3, q: "What do the red and white lights next to a runway (PAPI lights) tell a pilot on final approach?", options: ["Whether the runway is cleared for landing", "Whether the aircraft is too high, too low, or on the correct glide path", "The current wind speed and direction on the runway", "How much runway distance is remaining"], answer: 1 },
  { id: 4, q: "You are flying an Eastbound magnetic heading (090°) at cruising altitude. Which flight level should you select?", options: ["FL340", "FL350", "FL360", "FL380"], answer: 1 },
  { id: 5, q: "What does a runway numbered \"09L\" indicate about its direction?", options: ["It points toward 009° (North)", "It points toward 090° (East)", "It points toward 270° (West)", "It is 9,000 feet long"], answer: 1 },
  { id: 6, q: "In an Instrument Landing System (ILS), what does the \"Localizer\" provide?", options: ["Vertical descent guidance down to the runway", "Left-and-right alignment with the runway centerline", "Automatic throttle control during landing", "Distance remaining to the airport"], answer: 1 },
  { id: 7, q: "When Air Traffic Control instructs a pilot to \"Hold Short of Runway 27,\" where must the aircraft stop?", options: ["Just past the white piano-key markings on the runway", "Directly on top of the solid yellow lines", "Before the solid yellow hold-short lines on the taxiway", "Anywhere on the runway shoulder"], answer: 2 },
  { id: 8, q: "Which wind condition is ideal for an aircraft during takeoff and landing?", options: ["A tailwind pushing the aircraft from behind", "A headwind blowing toward the nose of the aircraft", "A direct 90-degree crosswind", "Calm air is required; commercial jets cannot land in wind"], answer: 1 },
  { id: 9, q: "What is the primary purpose of extending flaps on the wings before takeoff and landing?", options: ["To act as airbrakes and slow the plane down at cruise altitude", "To reduce fuel burn during climb", "To generate extra lift at slower airspeeds", "To help steer the plane on the ground"], answer: 2 },
  { id: 10, q: "What does \"V1\" speed represent during a takeoff roll?", options: ["The speed at which the pilot pulls back to lift the nose off the ground", "The maximum speed at which a takeoff can still be safely aborted", "The minimum speed needed to retract the landing gear", "The speed at which flaps must be fully retracted"], answer: 1 }
];

export const publicQuestions = EXAM_QUESTIONS.map(({ id, q, options }) => ({ id, q, options }));
