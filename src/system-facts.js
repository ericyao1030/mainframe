const builds = {
  'darwin arm64': 'Apple chip',
  'darwin x64': 'Intel Mac',
  'linux x64': '64-bit Linux',
};

// A fixed list, so the computer's language makes no difference.
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const twoDigits = (number) => String(number).padStart(2, '0');

function dateAndTime(date) {
  const day = `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  return `${day}, ${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

async function linuxName(readOsRelease) {
  const unknown = 'Linux, version unknown';
  try {
    const text = await readOsRelease();
    // The value may or may not be wrapped in quotes.
    return text.match(/^PRETTY_NAME=("?)(.+)\1$/m)?.[2] ?? unknown;
  } catch {
    // Not hidden: the screen says the version could not be found.
    return unknown;
  }
}

export async function systemFacts(values) {
  const { appVersion, platform, arch, macVersion, readOsRelease, noSandbox, now } = values;
  const system = platform === 'darwin' ? `macOS ${macVersion}` : await linuxName(readOsRelease);
  const build = builds[`${platform} ${arch}`] ?? `${platform} ${arch}`;
  const sandbox = noSandbox ? 'OFF' : 'ON';
  return { appVersion, system, build, sandbox, when: dateAndTime(now) };
}
