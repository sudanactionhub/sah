
export const VALIDATION_RULES = {
  firstname: { required: true, minLength: 2, maxLength: 100 },
  lastname: { required: true, minLength: 2, maxLength: 100 },
  email: { required: true, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  phonenumber: { required: false, pattern: /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/ },
  location: { required: true, minLength: 2, maxLength: 100 },
  organizationAffiliation: { required: false, maxLength: 200 },
  interests: { required: true },
  additionalInfo: { required: false, maxLength: 1000 },
  honeypot: { required: false },
};

export const FIELD_ORDER = [
  'firstname',
  'lastname',
  'email',
  'phonenumber',
  'location',
  'organizationAffiliation',
  'interests',
  'additionalInfo',
  'honeypot',
];

export const FIELD_TO_STEP = {
  firstname: 0,
  lastname: 0,
  email: 0,
  phonenumber: 0,
  location: 0,
  organizationAffiliation: 0,
  interests: 0,
  additionalInfo: 0,
  honeypot: 0,
};

function getFieldErrorMessage(fieldName) {
  const messages = {
    email: 'Please enter a valid email address',
    phonenumber: 'Please enter a valid phone number',
  };
  return messages[fieldName] || 'Please correct this field';
}

export function validateField(fieldName, value, formData = {}) {
  const rules = VALIDATION_RULES[fieldName];
  if (!rules) return { valid: true, error: null };

  const errors = [];

  if (rules.required) {
    if (Array.isArray(value)) {
      if (value.length === 0) errors.push('This field is required');
    } else if (!value || value.toString().trim() === '') {
      errors.push('This field is required');
    }
  }

  if (Array.isArray(value) && rules.minCount && value.length < rules.minCount) {
    errors.push(`Please select at least ${rules.minCount} option${rules.minCount > 1 ? 's' : ''}`);
  }

  if (typeof value === 'string' && value.trim()) {
    if (rules.minLength && value.trim().length < rules.minLength) {
      errors.push(`Minimum ${rules.minLength} characters required`);
    }
    if (rules.maxLength && value.trim().length > rules.maxLength) {
      errors.push(`Maximum ${rules.maxLength} characters allowed`);
    }
    if (rules.pattern && !rules.pattern.test(value.trim())) {
      errors.push(getFieldErrorMessage(fieldName));
    }
  }

  return { valid: errors.length === 0, error: errors[0] || null };
}

export function validateStep(step, formData) {
  const stepFields = {
    0: ['firstname', 'lastname', 'email', 'phonenumber', 'location', 'organizationAffiliation', 'interests', 'additionalInfo']
  };

  const fields = stepFields[step] || [];
  const errors = {};
  let isValid = true;

  fields.forEach((fieldKey) => {
    const result = validateField(fieldKey, formData[fieldKey], formData);
    if (!result.valid) {
      errors[fieldKey] = result.error;
      isValid = false;
    }
  });

  return { valid: isValid, errors };
}

export function validateFullForm(formData) {
  const errors = {};
  const invalidFields = [];

  Object.keys(VALIDATION_RULES).forEach((fieldKey) => {
    const result = validateField(fieldKey, formData[fieldKey], formData);
    if (!result.valid) {
      errors[fieldKey] = result.error;
      invalidFields.push(fieldKey);
    }
  });

  const invalidFieldsOrdered = FIELD_ORDER.filter((field) => invalidFields.includes(field));

  return {
    valid: invalidFieldsOrdered.length === 0,
    errors,
    invalidFieldsOrdered,
  };
}

export function getFirstInvalidField(formData) {
  const validation = validateFullForm(formData);
  if (validation.valid) return null;

  const firstInvalidField = validation.invalidFieldsOrdered[0];
  return {
    fieldName: firstInvalidField,
    step: FIELD_TO_STEP[firstInvalidField],
    errors: validation.errors,
    allErrors: validation.errors,
  };
}

export function sanitizeInput(value) {
  if (typeof value !== 'string') return value;
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .trim();
}

export function sanitizeFormData(formData) {
  const sanitized = { ...formData };

  const textFields = [
    'firstname',
    'lastname',
    'email',
    'phonenumber',
    'location',
    'organizationAffiliation',
    'additionalInfo',
    'honeypot',
  ];

  textFields.forEach((field) => {
    if (sanitized[field] != null) {
      sanitized[field] = sanitizeInput(String(sanitized[field]));
    }
  });

  if (Array.isArray(sanitized.interests)) {
    sanitized.interests = sanitized.interests.map((item) =>
      sanitizeInput(String(item))
    );
  }
  return sanitized;
}

export function checkAntiSpam(formData) {
  const issues = [];
  if (formData.honeypot && formData.honeypot.trim() !== '') {
    issues.push('Honeypot field populated');
  }
  return {
    isSpam: issues.length > 0,
    issues,
  };
}

export function prepareSubmissionData(formData) {
  return {
    ...sanitizeFormData(formData),
    submittedAt: new Date().toISOString(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
  };
}
