import { Redirect } from 'expo-router';

// Unknown paths (for example the web preview served from a sub-path) start the app.
export default function NotFound() {
  return <Redirect href="/" />;
}
