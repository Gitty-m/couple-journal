import { config } from '../config/index.js';
import { notFound } from './errorHandler.js';

/**
 * A part of the community that can be switched off (`config.features`): off, its addresses answer as if they didn't
 * exist. `when` limits it to some of the route's requests.
 */
export function requireFeature(name, { when = () => true } = {}) {
  return (req, res, next) => (config.features[name] || !when(req) ? next() : notFound(req, res, next));
}
