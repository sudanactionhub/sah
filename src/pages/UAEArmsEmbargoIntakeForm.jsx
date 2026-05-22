import { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/customSupabaseClient';
import {
  validateStep,
  checkAntiSpam,
  prepareSubmissionData,
  validateFullForm,
  getFirstInvalidField,
  FIELD_TO_STEP,
} from '@/utils/localadvocacyValidation';

const STEPS = [
  { title: 'Basic Information', description: 'Let\'s start with your contact details' },];

const CONTRIBUTION_OPTIONS = [
  'Press, Media and Public Awareness',
  'Policy Research',
  'Events & Convenings',
  'Protests & Community Mobilization Organizing',
  'Strategic planning or advising',
  'Not sure yet / open to discussion',
  'I Represent an Organization and am Open to Signing On to Public Statements or Letters',
];

const EXPERIENCE_OPTIONS = [
  'Humanitarian or nonprofit work',
  'Policy, advocacy, or human rights',
  'Research or data analysis',
  'Fundraising or donor relations',
  'Communications, media, or storytelling',
  'Program design or implementation',
  'Finance, accounting, or legal work',
  'Community organizing or grassroots leadership',
  'International or diaspora-based work',
  'Board service or organizational governance',
  'Other (please specify)',
];

const INVOLVEMENTLEVEL_OPTIONS = [
  'Local lead or organizer',
  'Participant',
];

const AVAILABILITY_OPTIONS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const HOURS_OPTIONS = [
  '<1 hour',
  '1–2 hours',
  '3–5 hours',
  '6+ hours',
  'Depends on the week',
];



const UAEArmsEmbargoIntakeForm = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState(() => {
    try {
      const saved = localStorage.getItem('localadvocacyFormData');
      return saved ? JSON.parse(saved) : getInitialFormData();
    } catch {
      return getInitialFormData();
    }
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { toast } = useToast();

  function focusFirstInvalidField(fieldName) {
    if (!fieldName) return;
    let el = document.querySelector(`[name="${fieldName}"]`);
    if (!el) el = document.querySelector(`fieldset [data-field-name="${fieldName}"] input`);
    if (!el) {
      const label = document.querySelector(`label[for="${fieldName}"]`);
      if (label) el = label.parentElement?.querySelector('input, select, textarea');
    }
    if (el && typeof el.focus === 'function') {
      el.focus();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function getInitialFormData() {
    return {
      firstname: '',
      lastname: '',
      email: '',
      phonenumber: '',
      location: '',
      organizationAffiliation: '',
      interests: [],
      additionalInfo: '',
      honeypot: '',
    };
  }

  useEffect(() => {
    localStorage.setItem('localadvocacyFormData', JSON.stringify(formData));
  }, [formData]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' && Array.isArray(prev[name])
        ? checked
          ? [...prev[name], value]
          : prev[name].filter((v) => v !== value)
        : type === 'checkbox'
        ? checked
          ? value
          : ''
        : value,
    }));
    if (errors[name]) setErrors((p) => ({ ...p, [name]: null }));
  };

  const handleCheckboxChange = (value, fieldName) => {
    setFormData((prev) => {
      const arr = prev[fieldName] || [];
      return { ...prev, [fieldName]: arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value] };
    });
    if (errors[fieldName]) setErrors((p) => ({ ...p, [fieldName]: null }));
  };

  const handleRadioChange = (value, fieldName) => {
    setFormData((prev) => ({ ...prev, [fieldName]: value }));
    if (errors[fieldName]) setErrors((p) => ({ ...p, [fieldName]: null }));
  };

   const goNext = () => {
   const validation = validateStep(currentStep, formData);
     if (!validation.valid) {
       setErrors(validation.errors);
       const firstInvalid = Object.keys(validation.errors)[0];
       if (firstInvalid) {
         setTimeout(() => focusFirstInvalidField(firstInvalid), 0);
       }
       return;
     }
     setErrors({});
     setCurrentStep((s) => Math.min(s + 1, STEPS.length - 1));
   };
   const goBack = () => setCurrentStep((s) => Math.max(s - 1, 0));
 
   const handleSubmit = async (e) => {
     e.preventDefault();
 
     const validation = validateFullForm(formData);
     if (!validation.valid) {
       setErrors(validation.errors);
       const firstInvalid = getFirstInvalidField(formData);
       if (firstInvalid) {
         setCurrentStep(firstInvalid.step);
         setTimeout(() => focusFirstInvalidField(firstInvalid.fieldName), 0);
       }
       toast({ variant: 'destructive', title: 'Please complete the highlighted required fields', description: 'Review the errors below.' });
       return;
     }
 
     const spamCheck = checkAntiSpam(formData);
     if (spamCheck.isSpam) {
       toast({ variant: 'destructive', title: 'Submission blocked', description: 'Our security system flagged this submission.' });
       return;
     }
 
     setLoading(true);
     setErrors({});
     try {
       const submissionData = prepareSubmissionData(formData);
       let success = false;
       let err = null;
       try {
         const resp = await fetch('/api/localadvocacy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(submissionData) });
         const data = await resp.json();
         if (!resp.ok) throw new Error(data.error || 'Failed to submit form');
         success = true;
       } catch (apiErr) {
         console.log('API failed, falling back to Supabase direct:', apiErr.message);
         const { error: dbError } = await supabase.from('localadvocacy_submissions').insert([{
           firstname: submissionData.firstname,
           lastname: submissionData.lastname,
           email: submissionData.email,
           phonenumber: submissionData.phonenumber,
           location: submissionData.location,
           payload_json: submissionData,
           created_at: new Date().toISOString(),
         }]);
         if (dbError) err = dbError; else success = true;
       }
       if (!success) throw err || new Error('Failed to submit form');
       localStorage.removeItem('localadvocacyFormData');
       setSubmitted(true);
       toast({ title: 'Thank you!', description: 'Your submission has been received.' });
     } catch (error) {
       console.error('Submission error:', error);
       toast({ variant: 'destructive', title: 'Submission failed', description: error.message || 'Please try again later.' });
     } finally {
       setLoading(false);
     }
   };
 
   const handleClearForm = () => {
     if (!window.confirm('Are you sure you want to clear all your responses?')) return;
     setFormData(getInitialFormData());
     setErrors({});
     setCurrentStep(0);
     localStorage.removeItem('localadvocacyFormData');
     toast({ title: 'Form cleared', description: 'All responses have been removed.' });
   };
 
  if (submitted) return <SuccessScreen />;

  return (
    <>
      <Helmet>
        <title>UAE Arms Embargo Intake Form - Sudan Action Hub</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="description" content="Join Sudan Action Hub as a volunteer, advisor, partner, or future board member." />
      </Helmet>

      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-6 px-4 sm:px-6 lg:px-8">
        <div className="w-full flex items-center justify-center mb-1">
          <img
            src="https://krziguirzqciqqjbstrx.supabase.co/storage/v1/object/public/UAE_Arms_Embargo/logo.png"
            alt="UAE Arms Embargo Logo"
            className="max-h-40 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
          />
        </div>
        <div className="max-w-2xl mx-auto">
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-8">
            <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-2">Advocate Interest Form</h1>
  <p className="text-gray-600 mt-4 text-sm leading-relaxed">
             If you’re an advocate for Sudan and want to help push for a UAE Arms Embargo, fill out this interest form and the Decolonize Sudan x SAH team will follow up with next steps.
            </p>
          </motion.div>

          <div className="mb-8">
            <div className="flex justify-between mb-3">
              {STEPS.map((step, index) => (
                <div key={index} className={`flex-1 h-2 rounded-full mx-1 transition-colors ${index <= currentStep ? 'bg-green-600' : 'bg-gray-300'}`} />
              ))}
            </div>
            <p className="text-sm text-gray-600 text-center">Step {currentStep + 1} of {STEPS.length}</p>
          </div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-lg shadow-lg p-8 sm:p-10">
            <div className="mb-8 border-b border-gray-200 pb-6">
              <h2 className="text-2xl font-bold text-gray-900">{STEPS[currentStep].title}</h2>
              <p className="text-gray-600 text-sm mt-1">{STEPS[currentStep].description}</p>
            </div>

            <form onSubmit={handleSubmit}>
              <AnimatePresence mode="wait">
                <motion.div key={currentStep} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                  {renderStepContent(currentStep, formData, handleInputChange, handleCheckboxChange, handleRadioChange, errors)}
                </motion.div>
              </AnimatePresence>

              <div className="mt-8 pt-6 border-t border-gray-200 flex justify-between items-center">
                <Button type="button" variant="outline" onClick={goBack} disabled={currentStep === 0} className="flex items-center gap-2">
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>

                {currentStep < STEPS.length - 1 ? (
                  <Button type="button" onClick={goNext} className="flex items-center gap-2">Next <ChevronRight className="h-4 w-4" /></Button>
                ) : (
                  <Button type="submit" disabled={loading} className="flex items-center gap-2">{loading ? 'Submitting...' : 'submit'}</Button>
                )}
              </div>

              <div className="mt-4 text-center">
                <button type="button" onClick={handleClearForm} className="text-sm text-gray-500 hover:text-gray-700 underline">Clear form</button>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    </>
  );
};

function renderStepContent(step, formData, handleInputChange, handleCheckboxChange, handleRadioChange, errors) {
  switch (step) {
    case 0:
      return <BasicInformationStep formData={formData} handleInputChange={handleInputChange} handleCheckboxChange={handleCheckboxChange} errors={errors} />;
    default:
      return null;
  }
}

function BasicInformationStep({ formData, handleInputChange, handleCheckboxChange, errors }) {
  return (
    <div className="space-y-6">
      <input type="hidden" name="honeypot" value={formData.honeypot} onChange={handleInputChange} />

      <FormField label="First Name" required error={errors?.firstname}>
        <input type="text" name="firstname" value={formData.firstname} onChange={handleInputChange} placeholder="John" className={inputClass(errors?.firstname)} />
      </FormField>

      <FormField label="Last Name" required error={errors?.lastname}>
        <input type="text" name="lastname" value={formData.lastname} onChange={handleInputChange} placeholder="Doe" className={inputClass(errors?.lastname)} />
      </FormField>

      <FormField label="Email Address" required error={errors?.email}>
        <input type="email" name="email" value={formData.email} onChange={handleInputChange} placeholder="john@example.com" className={inputClass(errors?.email)} />
      </FormField>

      <FormField label="Phone Number" error={errors?.phonenumber} helperText="Optional: include country code for international numbers">
        <input type="tel" name="phonenumber" value={formData.phonenumber} onChange={handleInputChange} placeholder="+1 (xxx) xxx-xxxx" className={inputClass(errors?.phonenumber)} />
      </FormField>

       <FormField label="Location" required error={errors?.location}>
        <input type="text" name="location" value={formData.location} onChange={handleInputChange} placeholder="City, State" className={inputClass(errors?.location)} />
      </FormField>

      <FormField label="Organization or Affiliation" error={errors?.organizationAffiliation} helperText="Optional: include if relevant">
        <input type="text" name="organizationAffiliation" value={formData.organizationAffiliation} onChange={handleInputChange} placeholder="Your organization" className={inputClass(errors?.organizationAffiliation)} />
      </FormField>
      
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">In What Ways Are You Most Interested in Contributing? <span className="text-red-500">*</span></label>
        <p className="text-xs text-gray-600 mb-3">Select at least one area</p>
        <fieldset className="space-y-2">
          <legend className="sr-only">Contribution interests</legend>
          {CONTRIBUTION_OPTIONS.map((option) => (
            <div key={option} className="flex items-start">
              <input type="checkbox" id={`contribution-${option}`} checked={formData.interests?.includes(option) || false} onChange={() => handleCheckboxChange(option, 'interests')} className="mt-1 rounded" />
              <label htmlFor={`contribution-${option}`} className="ml-3 text-sm text-gray-700 cursor-pointer">{option}</label>
            </div>
          ))}
        </fieldset>
        {errors?.interests && <ErrorMessage message={errors.interests} />}
      </div>


      <FormField label="Is There Anything Else You Would Like Us to Know?" error={errors?.additionalInfo} helperText="Optional: final thoughts or additional context">
        <textarea name="additionalInfo" value={formData.additionalInfo} onChange={handleInputChange} placeholder="Any final thoughts..." rows="4" className={inputClass(errors?.additionalInfo)} />
      </FormField>

    </div>
  );
}

function FormField({ label, required, error, helperText, children }) {
  return (
    <div>
      {label && (<label className="block text-sm font-medium text-gray-700 mb-2">{label} {required && <span className="text-red-500">*</span>}</label>)}
      {children}
      {helperText && <p className="text-xs text-gray-600 mt-1">{helperText}</p>}
      {error && <ErrorMessage message={error} />}
    </div>
  );
}

function ErrorMessage({ message }) {
  return (
    <div className="mt-2 flex items-start gap-2 text-sm text-red-600"><AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" /> <span>{message}</span></div>
  );
}

function inputClass(hasError) {
  return `w-full px-4 py-2 border rounded-lg text-sm transition-colors ${hasError ? 'border-red-500 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-green-500 focus:border-green-500'} focus:outline-none focus:ring-2`;
}

function SuccessScreen() {
  return (
    <>
      <Helmet>
        <title>Thank You - Sudan Action Hub</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-12 px-4 sm:px-6 lg:px-8 flex items-center">
        <div className="max-w-md mx-auto text-center">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 20 }} className="mb-6"><CheckCircle2 className="h-16 w-16 text-green-600 mx-auto" /></motion.div>
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-3xl font-bold text-gray-900 mb-4">Thank You!</motion.h1>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="text-gray-600 mb-8">Your submission has been received. We truly appreciate your interest in Sudan Action Hub. Our team will review your response and reach out as opportunities align with your interests and our evolving needs.</motion.p>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            <Button onClick={() => (window.location.href = '/')} className="inline-flex items-center justify-center">Return to Home</Button>
          </motion.div>
        </div>
      </div>
    </>
  );
}

export default UAEArmsEmbargoIntakeForm;
