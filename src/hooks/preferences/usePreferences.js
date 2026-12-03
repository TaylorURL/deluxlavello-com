import { useContext } from 'react';
import { Preferences } from '@context/preferences/PreferencesContext.jsx';

export default function usePreferences() {
  return useContext(Preferences);
}
