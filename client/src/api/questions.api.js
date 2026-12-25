import { http } from './http.js';

/** The question of the day in the couple journal: each sees the partner's answer only after answering too. */
export const questionsApi = {
  /** { day, question, mine, partner, partnerAnswered, partnerName } */
  today: (spaceId) => http.get(`/spaces/${spaceId}/questions/today`),
  answer: (spaceId, text) => http.put(`/spaces/${spaceId}/questions/today`, { text }),
  /** Earlier days both answered, newest first: [{ day, question, mine, partner }] */
  history: (spaceId) => http.get(`/spaces/${spaceId}/questions`),
};
