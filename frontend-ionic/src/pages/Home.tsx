import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonLoading,
  IonPage,
  IonText,
  IonToolbar,
} from '@ionic/react';
import {
  Answers,
  ApiError,
  AssessmentForm,
  AssessmentItem,
  AssessmentSection,
  getAssessmentForm,
  getCurrentMember,
  saveDisplayIdentity,
  getSavedAssessment,
  SavedAssessment,
  updateAssessment,
  login,
  logout,
  Member,
  register,
  submitAssessment,
  validateSection,
} from '../api';
import './Home.css';
import { assessmentPages } from '../assessmentPages';
import AssessmentQuestion from '../components/AssessmentQuestion';
import ArticleLibrary from '../components/ArticleLibrary';
import { loadMemberHome } from '../memberHome';
import MemberSidebar, { DashboardView } from '../components/MemberSidebar';
import SavedAssessmentView from '../components/SavedAssessmentView';
import { displayAnswer, hasDisclosedAnswers } from '../assessmentDisplay';
import './MemberDashboard.css';
import ProfileIdentity from '../components/ProfileIdentity';
import AuthPanel, { AuthValues } from '../components/AuthPanel';

function createSubmissionId(): string {
  if (!window.crypto?.getRandomValues) {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
      const random = Math.floor(Math.random() * 16);
      return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
    });
  }
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function answerForItem(item: AssessmentItem, answer?: Answers[string]): Answers[string] | undefined {
  if (!answer) {
    return undefined;
  }
  if (item.inputType === 'CONCERN') {
    if (!answer.status) {
      return undefined;
    }
    return {
      status: answer.status,
      ...(answer.status === 'OTHER' && answer.value ? { value: answer.value } : {}),
      ...(answer.status === 'CONCERN' && item.followUpPrompt && answer.followUpText ? { followUpText: answer.followUpText } : {}),
    };
  }
  if (item.inputType === 'SELECT') {
    if (!answer.value) {
      return undefined;
    }
    return {
      value: answer.value,
      ...(answer.value === 'OTHER' && answer.followUpText
        ? { followUpText: answer.followUpText }
        : {}),
    };
  }
  if (!answer.value?.trim()) {
    return undefined;
  }
  return {
    value: answer.value,
    ...(item.inputType === 'NUMBER' && answer.unit ? { unit: answer.unit } : {}),
  };
}

function sectionAnswers(section: AssessmentSection, answers: Answers): Answers {
  return section.items.reduce<Answers>((result, item) => {
    const answer = answerForItem(item, answers[item.id]);
    if (answer) {
      result[item.id] = answer;
    }
    return result;
  }, {});
}

function allAnswers(form: AssessmentForm, answers: Answers): Answers {
  return form.sections.reduce<Answers>(
    (result, section) => Object.assign(result, sectionAnswers(section, answers)),
    {},
  );
}

const Home: React.FC = () => {
  const [member, setMember] = useState<Member | null>(null);
  const [form, setForm] = useState<AssessmentForm | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [sectionFollowUps, setSectionFollowUps] = useState<Record<string, string>>({});
  const [pageIndex, setPageIndex] = useState(-1); // The introduction precedes the first question page.
  const [returnToReview, setReturnToReview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const [reviewing, setReviewing] = useState(false);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [savedAssessment, setSavedAssessment] = useState<SavedAssessment | null>(null);
  const [dashboardView, setDashboardView] = useState<DashboardView>('articles');
  const [editingAssessment, setEditingAssessment] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [notice, setNotice] = useState('');
  const updateId = useRef(createSubmissionId());
  const [welcomeName, setWelcomeName] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const contentRef = useRef<HTMLIonContentElement>(null);
  const [registerMode, setRegisterMode] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const submissionId = useRef(createSubmissionId());

  const pages = useMemo(() => assessmentPages(form?.sections ?? []), [form]);
  const page = pages[pageIndex];
  const currentSection = page?.section;
  const showQuestionnaire = Boolean(member && dashboardView !== 'profile' && form && (!completedAt || editingAssessment));
  const validationTarget = Object.keys(fieldErrors).map(field => field.split('.')[1])
    .find(id => page?.items.some(item => item.id === id) || currentSection?.id === id);
  const hasFamilyConcern = useMemo(() => {
    const familySection = form?.sections.find((section) => section.id === 'family_relationship_concerns');
    return Boolean(familySection?.items.some((item) => answers[item.id]?.status === 'CONCERN'));
  }, [answers, form]);

  const restoreMember = useCallback(async (currentMember: Member, isActive: () => boolean = () => true) => {
    setRestoring(true);
    setRestoreFailed(false);
    setError('');
    setForm(null);
    setSavedAssessment(null);
    setEditingAssessment(false);
    setDashboardView('articles');
    setConfirmClearAll(false);
    setNotice('');
    setAnswers({});
    setSectionFollowUps({});
    setCompletedAt(null);
    setShowWelcome(false);
    setReviewing(false);
    setPageIndex(-1);
    setReturnToReview(false);
    setWelcomeName([currentMember.firstName, currentMember.lastName].filter(Boolean).join(' '));
    submissionId.current = createSubmissionId();
    try {
      const state = await loadMemberHome();
      if (!isActive()) return;
      if (state.saved) {
        setSavedAssessment(state.saved);
        setAnswers(state.saved.answers);
        setSectionFollowUps(state.saved.sectionFollowUps ?? {});
        setCompletedAt(state.saved.completedAt);
        setShowWelcome(true);
      } else {
        setForm(state.form);
      }
    } catch (requestError) {
      if (isActive()) {
        setRestoreFailed(true);
        setError(requestError instanceof Error ? requestError.message : 'Could not restore your account.');
      }
    } finally {
      if (isActive()) setRestoring(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const currentMember = await getCurrentMember();
        if (!active) {
          return;
        }
        setMember(currentMember);
        if (currentMember) {
          await restoreMember(currentMember, () => active);
        }
      } catch (requestError) {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : 'Could not connect to the backend.');
        }
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    };
    void initialize();
    return () => {
      active = false;
    };
  }, [restoreMember]);

  // Ionic retains IonContent scroll position between sections unless reset explicitly.
  useEffect(() => {
    const content = contentRef.current;
    if (initializing || !content) return;
    const frame = requestAnimationFrame(() => {
      const target = validationTarget && document.getElementById('question-' + validationTarget);
      if (target) {
        target.focus();
        target.scrollIntoView?.({ block: 'center' });
      } else {
        void content.scrollToTop(0).catch(() => undefined);
        heading.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pageIndex, validationTarget, reviewing, completedAt, showWelcome, initializing, restoring, registerMode, dashboardView, editingAssessment]);

  const clearErrors = () => {
    setError('');
    setFieldErrors({});
  };

  const reloadForm = async () => {
    clearErrors();
    setBusy(true);
    try {
      setForm(await getAssessmentForm());
    } catch (requestError) {
      handleError(requestError);
    } finally {
      setBusy(false);
    }
  };

  const handleError = (requestError: unknown) => {
    if (requestError instanceof ApiError) {
      setError(requestError.message);
      setFieldErrors(requestError.fieldErrors);
    } else {
      setError(requestError instanceof Error ? requestError.message : 'The request could not be completed.');
    }
  };

  const handleAuthentication = async (values: AuthValues) => {
    const { firstName, lastName, email, password, ageConfirmed, termsAccepted } = values;
    clearErrors();
    if (registerMode && (!ageConfirmed || !termsAccepted)) {
      setError('Confirm age eligibility and accept the terms and educational disclaimer to create an account.');
      return;
    }
    if (registerMode && (!firstName.trim() || !lastName.trim())) {
      setError('Enter your first and last name to create an account.');
      return;
    }
    setBusy(true);
    try {
      const authenticatedMember = registerMode
        ? await register(email, password, ageConfirmed, termsAccepted, firstName, lastName, values.username, values.identity)
        : await login(email, password);
      setMember(authenticatedMember);
      await restoreMember(authenticatedMember);
    } catch (requestError) {
      handleError(requestError);
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    clearErrors();
    setSigningOut(true);
    setBusy(true);
    try {
      await logout();
      setMember(null);
      setRegisterMode(false);
      setSavedAssessment(null);
      setEditingAssessment(false);
      setDashboardView('articles');
      setConfirmClearAll(false);
      setNotice('');
      setForm(null);
      setAnswers({});
      setSectionFollowUps({});
      setPageIndex(-1);
      setReturnToReview(false);
      setReviewing(false);
      setCompletedAt(null);
      setShowWelcome(false);
      setWelcomeName('');
      setRestoreFailed(false);
    } catch (requestError) {
      handleError(requestError);
    } finally {
      setSigningOut(false);
      setBusy(false);
    }
  };

  const navigateDashboard = async (view: DashboardView) => {
    if (busy || editingAssessment) return;
    clearErrors();
    setNotice('');
    if (view !== 'assessment') { setDashboardView(view); return; }
    setBusy(true);
    try {
      const [saved, questionnaire] = await Promise.all([getSavedAssessment(), getAssessmentForm()]);
      if (!saved) throw new Error('No saved assessment was found. Refresh your account before continuing.');
      if (saved.formVersion !== questionnaire.version) {
        throw new Error('The questionnaire has changed. Editing this version is not available yet.');
      }
      setSavedAssessment(saved);
      setAnswers(saved.answers);
      setSectionFollowUps(saved.sectionFollowUps ?? {});
      setForm(questionnaire);
      setDashboardView('assessment');
    } catch (requestError) { handleError(requestError); }
    finally { setBusy(false); }
  };

  const startEditing = () => {
    if (!savedAssessment || !form) return;
    clearErrors();
    setNotice('');
    setAnswers(savedAssessment.answers);
    setSectionFollowUps(savedAssessment.sectionFollowUps ?? {});
    setPageIndex(0);
    setReturnToReview(false);
    setReviewing(false);
    setConfirmClearAll(false);
    updateId.current = createSubmissionId();
    setEditingAssessment(true);
  };

  const cancelEditing = () => {
    if (!savedAssessment || busy) return;
    setAnswers(savedAssessment.answers);
    setSectionFollowUps(savedAssessment.sectionFollowUps ?? {});
    setEditingAssessment(false);
    setReviewing(false);
    setPageIndex(-1);
    setReturnToReview(false);
    setConfirmClearAll(false);
    clearErrors();
    setDashboardView('assessment');
  };

  const clearingAll = editingAssessment && savedAssessment !== null
    && hasDisclosedAnswers(savedAssessment.answers)
    && !hasDisclosedAnswers(answers)
    && !(hasFamilyConcern && Object.values(sectionFollowUps).some((value) => value.trim()));

  const updateAnswer = (itemId: string, answer: Answers[string]) => {
    setAnswers((current) => ({ ...current, [itemId]: answer }));
  };

  const familyText = hasFamilyConcern ? sectionFollowUps.family_relationship_concerns?.trim() : '';
  const applicableFollowUps: Record<string, string> = familyText ? { family_relationship_concerns: familyText } : {};

  const editReviewPage = (index: number) => {
    clearErrors();
    setPageIndex(index);
    setReturnToReview(true);
    setReviewing(false);
  };

  const handleAssessmentError = (requestError: unknown) => {
    handleError(requestError);
    if (!(requestError instanceof ApiError)) return;
    const fields = Object.keys(requestError.fieldErrors);
    const index = pages.findIndex(candidate => fields.some(field => {
      const [group, id] = field.split('.');
      if (group === 'sectionFollowUps') return candidate.section.id === id && candidate.number === candidate.total;
      return group === 'answers' && candidate.items.some(item => item.id === id);
    }));
    if (index >= 0) {
      if (reviewing) setReturnToReview(true);
      setReviewing(false);
      setPageIndex(index);
    }
  };

  const errorsFor = (prefix: string) => Object.entries(fieldErrors)
    .filter(([key]) => key === prefix || key.startsWith(prefix + '.')).map(([, message]) => message);

  const continueSection = async () => {
    if (!form || !currentSection) {
      return;
    }
    clearErrors();
    if (page.number < page.total && !returnToReview) {
      setPageIndex(pageIndex + 1);
      return;
    }
    setBusy(true);
    try {
      await validateSection(
        form.version,
        currentSection.id,
        sectionAnswers(currentSection, answers),
        currentSection.id === 'family_relationship_concerns' ? applicableFollowUps : {},
      );
      if (pageIndex < pages.length - 1 && !returnToReview) {
        setPageIndex(pageIndex + 1);
      } else {
        setReviewing(true);
      }
    } catch (requestError) {
      handleAssessmentError(requestError);
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!form) {
      return;
    }
    clearErrors();
    setBusy(true);
    try {
      if (editingAssessment && savedAssessment) {
        if (clearingAll && !confirmClearAll) {
          setError('Confirm that all saved answers will be removed before saving.');
          return;
        }
        const saved = await updateAssessment(form.version, updateId.current, savedAssessment.revision ?? 0,
          allAnswers(form, answers), applicableFollowUps, confirmClearAll);
        setSavedAssessment(saved);
        setAnswers(saved.answers);
        setSectionFollowUps(saved.sectionFollowUps ?? {});
        setCompletedAt(saved.completedAt);
        setEditingAssessment(false);
        setReviewing(false);
        setConfirmClearAll(false);
        setDashboardView('assessment');
        setNotice('Your assessment changes were saved. Your articles now use the updated answers.');
      } else {
        const response = await submitAssessment(form.version, submissionId.current, allAnswers(form, answers), applicableFollowUps);
        setCompletedAt(response.completedAt);
        setSavedAssessment({ formVersion: form.version, completedAt: response.completedAt,
          updatedAt: response.completedAt, revision: 0, answers: allAnswers(form, answers), sectionFollowUps: applicableFollowUps });
      }
    } catch (requestError) {
      handleAssessmentError(requestError);
    } finally {
      setBusy(false);
    }
  };

  if (initializing) {
    return (
      <IonPage>
        <IonContent className="ion-padding"><p role="status">Connecting to Well Live...</p></IonContent>
      </IonPage>
    );
  }

  const profilePanel = member && dashboardView === 'profile' && (
    <section className="wl-account-panel" aria-labelledby="profile-heading">
      <p className="wl-eyebrow">Your account</p>
      <h1 ref={heading} tabIndex={-1} id="profile-heading">My profile</h1>
      <dl className="wl-profile-data">
        <div><dt>Username</dt><dd>{member.username || 'Sign in with your email'}</dd></div>
        <div><dt>Name</dt><dd>{welcomeName || 'Not provided'}</dd></div>
        <div><dt>Email</dt><dd>{member.email}</dd></div>
        <div><dt>Health assessment</dt><dd>{completedAt ? 'Completed' : (form ? 'In progress' : 'Unavailable')}</dd></div>
        {completedAt && <div><dt>Last updated</dt><dd>{new Date(savedAssessment?.updatedAt ?? completedAt).toLocaleString()}</dd></div>}
      </dl>
      <ProfileIdentity identity={member.identity} busy={busy} onSave={async choice => {
        setBusy(true);
        try {
          const updated = await saveDisplayIdentity(choice);
          setMember(updated);
          return updated.identity;
        } finally {
          setBusy(false);
        }
      }} />
      <button type="button" className="wl-button" disabled={busy} onClick={() => {
        if (completedAt) void navigateDashboard('assessment');
        else setDashboardView('articles');
      }}>{completedAt ? 'View my assessment' : 'Back to assessment'}</button>
    </section>
  );

  return (
    <IonPage>
      <IonHeader className="ion-no-border wl-header">
        <IonToolbar>
          <div className="wl-header-row">
            <span className="wl-wordmark"><span aria-hidden="true" className="wl-leaves" />Well Live</span>
            {member && (!completedAt || !showWelcome || editingAssessment) && (
              <button type="button" className="wl-header-signout" onClick={handleLogout}
                disabled={busy || restoring || editingAssessment} aria-busy={signingOut}>
                {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
            )}
          </div>
        </IonToolbar>
      </IonHeader>
      <IonContent ref={contentRef} className={member ? 'ion-padding' : 'wl-auth-content'}>
        {member && error && (
          <IonText color="danger">
            <p role="alert">{error}</p>
            {!validationTarget && Object.entries(fieldErrors).length > 0 && (
              <ul>
                {Object.entries(fieldErrors).map(([field, message]) => (
                  <li key={field}>{field}: {message}</li>
                ))}
              </ul>
            )}
          </IonText>
        )}

        {!member && (
          <AuthPanel key={registerMode ? 'register' : 'signin'} registerMode={registerMode}
            busy={busy} error={error} fieldErrors={fieldErrors} onSubmit={handleAuthentication}
            onSwitch={() => { clearErrors(); setRegisterMode((current) => !current); }} />
        )}

        {member && !completedAt && !restoring && (
          dashboardView === 'profile' ? profilePanel :
            <button type="button" className="wl-button wl-button--outline" disabled={busy}
              onClick={() => setDashboardView('profile')}>My profile</button>
        )}

        {member && editingAssessment && (
          <section className="wl-edit-banner" aria-label="Assessment editing">
            <h2>Editing your assessment</h2>
            <p>Changes stay private to this screen until you review and save. Cancel editing to navigate or sign out.</p>
            <div className="wl-edit-controls">
              <button type="button" className="wl-button wl-button--outline" disabled={busy} onClick={cancelEditing}>Cancel changes</button>
              <button type="button" className="wl-button wl-button--outline" disabled={busy} onClick={() => {
                clearErrors(); setAnswers({}); setSectionFollowUps({}); setConfirmClearAll(false); setReviewing(true);
              }}>Clear all answers</button>
            </div>
          </section>
        )}

        {showQuestionnaire && form && !reviewing && (
          <section className="assessment-panel">
            {!page ? (
              <>
                <h1 ref={heading} tabIndex={-1}>Health assessment</h1>
                <p>{form.explanation}</p>
                <button className="wl-button" disabled={busy} onClick={() => setPageIndex(0)}>Begin assessment</button>
                <details className="wl-library-entry">
                  <summary>Browse wellness articles</summary>
                  <ArticleLibrary answers={{}} />
                </details>
              </>
            ) : (
              <>
                <p className="assessment-position" id="assessment-position">
                  Section {page.sectionIndex + 1} of {form.sections.length} / Page {page.number} of {page.total} in this section
                </p>
                <h1 ref={heading} tabIndex={-1} aria-describedby="assessment-position">{page.section.title}</h1>
                <p>Every question is optional. Leave a question unanswered to skip it.</p>
                {page.items.map(item => (
                  <AssessmentQuestion key={item.id} item={item} answer={answers[item.id]} disabled={busy}
                    errors={errorsFor('answers.' + item.id)} onChange={updateAnswer} />
                ))}
                {page.section.id === 'family_relationship_concerns' && hasFamilyConcern && page.number === page.total && (
                  <fieldset className="assessment-card" disabled={busy} id={'question-' + page.section.id} tabIndex={-1}
                    aria-describedby="family-error">
                    <legend>{page.section.followUpPrompt}</legend>
                    <textarea autoComplete="off" aria-label={page.section.followUpPrompt ?? 'Specify concern'} maxLength={500}
                      aria-describedby="family-error" rows={2} value={sectionFollowUps[page.section.id] ?? ''}
                      onChange={event => setSectionFollowUps({ ...sectionFollowUps, [page.section.id]: event.target.value })} />
                    <span id="family-error" className="assessment-error">{errorsFor('sectionFollowUps.' + page.section.id).join(' ')}</span>
                  </fieldset>
                )}
                <div className="assessment-actions">
                  <button className="wl-button wl-button--outline" disabled={busy || (editingAssessment && pageIndex === 0)}
                    onClick={() => { clearErrors(); setReturnToReview(false); setPageIndex(pageIndex - 1); }}>Back</button>
                  <button className="wl-button" disabled={busy} onClick={continueSection}>
                    {returnToReview ? 'Return to review' : pageIndex === pages.length - 1 ? 'Review answers' : 'Continue'}
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {member && dashboardView !== 'profile' && !restoring && restoreFailed && (
          <section>
            <h2>Could not restore your account</h2>
            <p>Your saved assessment has not been changed. Retry loading it before continuing.</p>
            <IonButton disabled={busy} onClick={() => { void restoreMember(member); }}>Retry restoring account</IonButton>
            <details className="wl-library-entry">
              <summary>Browse wellness articles</summary>
              <ArticleLibrary answers={null} />
            </details>
          </section>
        )}

        {member && dashboardView !== 'profile' && !restoring && !restoreFailed && !form && !completedAt && (
          <section>
            <h2>Assessment form unavailable</h2>
            <p>You are signed in, but the questionnaire could not be loaded.</p>
            <IonButton onClick={reloadForm} disabled={busy}>Retry loading form</IonButton>
          </section>
        )}

        {showQuestionnaire && form && reviewing && (
          <section className="assessment-panel">
            <h1 ref={heading} tabIndex={-1}>Review your answers</h1>
            <p>Open a section to check or edit your answers before saving.</p>
            <div className="wl-saved-sections">
              {form.sections.map(section => (
                <details key={section.id}>
                  <summary>{section.title}</summary>
                  {pages.map((entry, index) => entry.section.id === section.id && (
                    <div key={index} className="assessment-review-page">
                      <button className="wl-button wl-button--outline" disabled={busy}
                        aria-label={'Edit ' + section.title + ', page ' + entry.number}
                        onClick={() => editReviewPage(index)}>Edit page {entry.number}</button>
                      <dl>
                        {entry.items.map(item => {
                          const answer = answerForItem(item, answers[item.id]);
                          return (
                            <div className="wl-saved-answer" key={item.id}>
                              <dt>{item.question}</dt>
                              <dd>{displayAnswer(item, answer)}
                                {answer?.followUpText && <p>{item.followUpPrompt ?? 'Please specify'}: {answer.followUpText}</p>}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    </div>
                  ))}
                  {applicableFollowUps[section.id] && (
                    <p>{section.followUpPrompt}: {applicableFollowUps[section.id]}</p>
                  )}
                </details>
              ))}
            </div>
            {clearingAll && (
              <div className="wl-clear-confirmation">
                <label><input type="checkbox" disabled={busy} checked={confirmClearAll}
                  onChange={(event) => setConfirmClearAll(event.target.checked)} />
                  I confirm that all previously saved answers will be removed and my articles will return to general content.
                </label>
              </div>
            )}
            <div className="assessment-actions">
              <button className="wl-button wl-button--outline" disabled={busy}
                onClick={() => { clearErrors(); setReturnToReview(false); setReviewing(false); }}>Back to answers</button>
              <button className="wl-button" disabled={busy || (clearingAll && !confirmClearAll)} onClick={submit}>
                {editingAssessment ? 'Save changes' : 'Submit assessment'}
              </button>
            </div>
          </section>
        )}

        {completedAt && !showWelcome && !editingAssessment && (
          <section>
            <h2>Assessment submitted</h2>
            <p>Your assessment was saved successfully.</p>
            <p>Completed at: {new Date(completedAt).toLocaleString()}</p>
            <IonButton onClick={() => setShowWelcome(true)}>
              Continue to home
            </IonButton>
          </section>
        )}

        {member && completedAt && showWelcome && !editingAssessment && (
          <div className="wl-dashboard">
            <div className="wl-dashboard-main">
              {notice && <p className="wl-save-notice" role="status">{notice}</p>}
              {dashboardView === 'articles' && (
                <>
                  <section className="wl-dashboard-welcome" aria-labelledby="welcome-heading">
                    <p className="wl-eyebrow">Well Live</p>
                    <h1 id="welcome-heading">{welcomeName.trim() ? `Welcome, ${welcomeName.trim()}!` : 'Welcome to Well Live'}</h1>
                    <p>Your space for wellness education and support.</p>
                  </section>
                  <ArticleLibrary answers={savedAssessment?.answers ?? {}} />
                </>
              )}
              {dashboardView === 'profile' && profilePanel}
              {dashboardView === 'assessment' && savedAssessment && form && (
                <SavedAssessmentView saved={savedAssessment} form={form} onEdit={startEditing} busy={busy} />
              )}
            </div>
            <MemberSidebar member={member} active={dashboardView} busy={busy || restoring}
              onNavigate={(view) => { void navigateDashboard(view); }} onLogout={() => { void handleLogout(); }} />
          </div>
        )}
      </IonContent>
      <IonLoading isOpen={restoring || (busy && !showQuestionnaire)} message={restoring ? 'Restoring your account...' : 'Please wait...'} />
    </IonPage>
  );
};

export default Home;
