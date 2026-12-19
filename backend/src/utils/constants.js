/**
 * Domain constants shared across validation, controllers, and seed scripts.
 */
const INTEREST_OPTIONS = [
  'AI / Machine Learning',
  'Web & Mobile Development',
  'IoT & Embedded Systems',
  'Cybersecurity',
  'Cloud & DevOps',
  'FinTech',
  'HealthTech',
  'EdTech',
  'CleanTech & Sustainability',
  'Robotics & Automation',
  'Data Science & Analytics',
  'AR / VR & Spatial Computing',
  'Blockchain & Web3',
  'Biotechnology',
];

const IDEA_CATEGORIES = [
  'AI / Machine Learning',
  'HealthTech',
  'EdTech',
  'FinTech',
  'CleanTech & Sustainability',
  'IoT & Smart Systems',
  'Cybersecurity',
  'Web & Mobile Platforms',
  'Robotics & Automation',
  'Data Science & Analytics',
  'AR / VR',
  'Social Impact',
];

const IDEA_STATUSES = ['Draft', 'Submitted', 'Under Review', 'In Progress', 'Completed'];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(val) {
  return typeof val === 'string' && UUID_REGEX.test(val);
}

module.exports = {
  INTEREST_OPTIONS,
  IDEA_CATEGORIES,
  IDEA_STATUSES,
  isValidUUID,
};
