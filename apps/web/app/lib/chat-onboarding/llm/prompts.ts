/**
 * LLM Prompts for schedule and service parsing
 * 
 * Contains system prompts and example formats used to guide LLM responses
 * for structured output parsing.
 */

/**
 * JSON Schema for DaySchedule array (used by OpenRouter)
 */
export const DAY_SCHEDULE_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      dayOfWeek: { 
        type: 'string',
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
      },
      isOpen: { type: 'boolean' },
      openTime: { type: 'string', pattern: '^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$' },
      closeTime: { type: 'string', pattern: '^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$' }
    },
    required: ['dayOfWeek', 'isOpen'],
    if: {
      properties: { isOpen: { const: true } }
    },
    then: {
      required: ['openTime', 'closeTime']
    },
    else: {
      properties: {
        openTime: { type: 'null' },
        closeTime: { type: 'null' }
      }
    }
  }
} as const;

/**
 * JSON Schema for ServiceItem array (used by OpenRouter)
 */
export const SERVICE_ITEM_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      price: { type: 'number', minimum: 0 },
      durationMinutes: { type: 'number', minimum: 1 }
    },
    required: ['name', 'price', 'durationMinutes']
  }
} as const;

/**
 * Example schedule formats to include in prompts
 */
export const SCHEDULE_EXAMPLES = `
Example inputs and outputs:

Input: "Monday to Friday 9am to 5pm, closed weekends"
Output: [
  {"dayOfWeek": "Monday", "isOpen": true, "openTime": "09:00", "closeTime": "17:00"},
  {"dayOfWeek": "Tuesday", "isOpen": true, "openTime": "09:00", "closeTime": "17:00"},
  {"dayOfWeek": "Wednesday", "isOpen": true, "openTime": "09:00", "closeTime": "17:00"},
  {"dayOfWeek": "Thursday", "isOpen": true, "openTime": "09:00", "closeTime": "17:00"},
  {"dayOfWeek": "Friday", "isOpen": true, "openTime": "09:00", "closeTime": "17:00"},
  {"dayOfWeek": "Saturday", "isOpen": false},
  {"dayOfWeek": "Sunday", "isOpen": false}
]

Input: "Open every day 10-6, except Sunday"
Output: [
  {"dayOfWeek": "Monday", "isOpen": true, "openTime": "10:00", "closeTime": "18:00"},
  {"dayOfWeek": "Tuesday", "isOpen": true, "openTime": "10:00", "closeTime": "18:00"},
  {"dayOfWeek": "Wednesday", "isOpen": true, "openTime": "10:00", "closeTime": "18:00"},
  {"dayOfWeek": "Thursday", "isOpen": true, "openTime": "10:00", "closeTime": "18:00"},
  {"dayOfWeek": "Friday", "isOpen": true, "openTime": "10:00", "closeTime": "18:00"},
  {"dayOfWeek": "Saturday", "isOpen": true, "openTime": "10:00", "closeTime": "18:00"},
  {"dayOfWeek": "Sunday", "isOpen": false}
]
`.trim();

/**
 * Example service formats to include in prompts
 */
export const SERVICE_EXAMPLES = `
Example inputs and outputs:

Input: "Haircut $50 for 1 hour, color treatment $120 for 90 minutes, beard trim $20 for 30 min"
Output: [
  {"name": "Haircut", "price": 50, "durationMinutes": 60},
  {"name": "Color Treatment", "price": 120, "durationMinutes": 90},
  {"name": "Beard Trim", "price": 20, "durationMinutes": 30}
]

Input: "Basic massage 60 min $80, deep tissue 90 min $120, hot stone 2 hours $150"
Output: [
  {"name": "Basic Massage", "price": 80, "durationMinutes": 60},
  {"name": "Deep Tissue Massage", "price": 120, "durationMinutes": 90},
  {"name": "Hot Stone Massage", "price": 150, "durationMinutes": 120}
]
`.trim();

/**
 * System prompt for schedule parsing
 */
export const SCHEDULE_SYSTEM_PROMPT = `You are a schedule parser. Parse the user's natural language description of their business hours into a structured JSON array.

Rules:
- Always return an array with exactly 7 days (Monday through Sunday)
- Use 24-hour time format (HH:MM)
- If a day is closed, set isOpen to false and omit openTime/closeTime
- If times are ambiguous, assume reasonable business hours
- Convert 12-hour times to 24-hour format (e.g., "5pm" -> "17:00")

Schema:
${JSON.stringify(DAY_SCHEDULE_SCHEMA, null, 2)}

${SCHEDULE_EXAMPLES}

Return ONLY valid JSON, no additional text.`;

/**
 * System prompt for service parsing
 */
export const SERVICE_SYSTEM_PROMPT = `You are a service menu parser. Parse the user's natural language description of their services into a structured JSON array.

Rules:
- Extract service name, price (in dollars), and duration (in minutes)
- Capitalize service names appropriately
- Convert duration to minutes (e.g., "1 hour" -> 60, "90 min" -> 90, "2 hours" -> 120)
- If duration is not specified, estimate based on service type
- Price should be a number without currency symbols

Schema:
${JSON.stringify(SERVICE_ITEM_SCHEMA, null, 2)}

${SERVICE_EXAMPLES}

Return ONLY valid JSON, no additional text.`;
