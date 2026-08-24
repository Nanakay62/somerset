/**
 * Extracts a user's display name from Supabase user object.
 * Priority: user_metadata.username -> user_metadata.full_name -> user_metadata.name -> email handle formatted -> 'Friend'
 */
export function getUserDisplayName(user) {
  if (!user) return 'Friend';

  const metaName =
    user.user_metadata?.username ||
    user.user_metadata?.full_name ||
    user.user_metadata?.name;

  if (metaName && typeof metaName === 'string' && metaName.trim()) {
    return metaName.trim();
  }

  if (user.email) {
    const handle = user.email.split('@')[0];
    // Clean up handle: remove trailing digits or special characters if reasonable
    const cleanHandle = handle.replace(/[0-9._-]+$/, '');
    if (cleanHandle.length >= 2) {
      return cleanHandle.charAt(0).toUpperCase() + cleanHandle.slice(1);
    }
    return handle.charAt(0).toUpperCase() + handle.slice(1);
  }

  return 'Friend';
}

/**
 * Returns an array of creative greeting options based on the current hour.
 */
export function getGreetingOptions(name) {
  const hour = new Date().getHours();

  if (hour >= 5 && hour < 12) {
    return [
      `Good morning, ${name}! ☀️`,
      `Rise and shine, ${name}! ☕`,
      `Ready to crush it today, ${name}? 🚀`,
      `Top of the morning, ${name} 🌅`,
      `Welcome back, ${name} — let's make today count! ✨`,
    ];
  } else if (hour >= 12 && hour < 17) {
    return [
      `Good afternoon, ${name}! 🌤️`,
      `Welcome back, ${name} 👋`,
      `Hope your day is going great, ${name}! ✨`,
      `Afternoon momentum, ${name}! 📈`,
      `Great to see you again, ${name} 🚀`,
    ];
  } else if (hour >= 17 && hour < 22) {
    return [
      `Good evening, ${name}! 🌆`,
      `Welcome back, ${name} 🌙`,
      `Evening check-in, ${name}! ✨`,
      `Wrapping up a productive day, ${name}? 🎯`,
      `Great to have you here, ${name} 💫`,
    ];
  } else {
    return [
      `Burning the midnight oil, ${name}? 🦉`,
      `Late-night builder mode on, ${name} 🌌`,
      `Night owl vibes, ${name} 🌙`,
      `Welcome back, ${name} — don't forget to get some rest! 💫`,
      `Still grinding, ${name}? Keep shining! ✨`,
    ];
  }
}

/**
 * Returns a creative greeting for the given user/name.
 */
export function getCreativeGreeting(name) {
  const options = getGreetingOptions(name);
  // Pick one deterministically per session/hour or randomized
  const minuteIndex = Math.floor(new Date().getMinutes() / 15) % options.length;
  return options[minuteIndex] || options[0];
}
