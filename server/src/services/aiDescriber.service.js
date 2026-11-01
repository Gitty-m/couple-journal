import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { config } from '../config/index.js';

// Mirrors MOODS in client/src/constants/ideas.js, so the suggested mood is one the form can show.
const MOODS = ['❤️', '😍', '😂', '🥹', '🌅', '🎉', '🍝', '🏖️'];

// Models that accept server-side fallbacks: if one declines a request, the API retries it on another model.
const MODELS_WITH_FALLBACKS = new Set(['claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5']);

const SYSTEM_PROMPT = `You help a couple turn their photos into a shared journal.
You get a few photos from one moment in their life, with its date and place when known.
Write the journal entry in natural, warm Hebrew, the way the couple would write it themselves:
- title: what they did, up to 60 characters, e.g. "שקיעה בחוף בית ינאי" or "ארוחת שישי אצל ההורים".
- text: one or two short sentences about the moment, based only on what the photos show. Don't invent names or events.
- mood: the emoji from the list that fits best.
If the photos aren't clear, write a simple title from the place and the kind of moment.`;

const MOMENT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    text: { type: 'string' },
    mood: { type: 'string', enum: MOODS },
  },
  required: ['title', 'text', 'mood'],
  additionalProperties: false,
};

const momentSchema = z.object({
  title: z.string().trim().min(1).max(120),
  text: z.string().trim().max(1000),
  mood: z.enum(MOODS),
});

const client = config.ai.apiKey ? new Anthropic({ apiKey: config.ai.apiKey }) : null;

function describeContext({ date, endDate, place, photoCount }) {
  return [
    `Date: ${date}${endDate && endDate !== date ? ` to ${endDate}` : ''}`,
    `Place: ${place ?? 'unknown'}`,
    `Photos in this moment: ${photoCount} (you see up to 3 of them)`,
  ].join('\n');
}

/** Writes a title, a short text and a mood for a moment from a few of its photos, using Claude. */
export const aiDescriber = {
  isEnabled: () => client !== null,

  /**
   * @param moment {date, endDate, place, photoCount}
   * @param images JPEG buffers (small previews)
   * @returns {title, text, mood}, or null when AI is off or the request didn't produce a usable answer.
   */
  async describeMoment(moment, images) {
    if (!client) return null;

    const fallbacks = MODELS_WITH_FALLBACKS.has(config.ai.model)
      ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }
      : {};

    try {
      const response = await client.beta.messages.create({
        model: config.ai.model,
        max_tokens: 4000,
        ...fallbacks,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: MOMENT_JSON_SCHEMA } },
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: [
              ...images.map((buffer) => ({
                type: 'image',
                source: { type: 'base64', media_type: 'image/jpeg', data: buffer.toString('base64') },
              })),
              { type: 'text', text: describeContext(moment) },
            ],
          },
        ],
      });

      // refusal or max_tokens: no complete answer to read.
      if (response.stop_reason !== 'end_turn') return null;
      const answer = response.content.find((block) => block.type === 'text');
      const parsed = momentSchema.safeParse(JSON.parse(answer?.text ?? 'null'));
      return parsed.success ? parsed.data : null;
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) {
        console.warn('AI description failed: ANTHROPIC_API_KEY was rejected');
      } else if (err instanceof Anthropic.APIError) {
        console.warn(`AI description failed: ${err.status} ${err.message}`);
      } else if (err instanceof SyntaxError) {
        console.warn('AI description failed: the answer was not valid JSON');
      } else {
        throw err;
      }
      return null;
    }
  },
};
