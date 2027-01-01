import { resolveHomeTexts } from '../components/home/homeDefaults.js';
import { useBranding } from '../state/brandingState.jsx';

/** The texts the public home shows for this business (SPEC 53). */
export const useHomeTexts = () => resolveHomeTexts(useBranding());
