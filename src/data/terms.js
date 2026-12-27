// Terms for each account type, drafted from the Lucidkonnect provider agreement, governance manual,
// onboarding procedure and staff manual. [Square brackets] mark facts the company still has to supply.
//
// Keep TERMS_APPROVED false until a lawyer qualified in Ghana has approved the wording and every bracket
// is filled. Then set it to true: sign-up will ask people to accept, and the version is saved with the time.
// Change TERMS_VERSION whenever the wording changes.
export const TERMS_APPROVED = false;
export const TERMS_VERSION = '2026-12-draft-1';

const COMPANY = ['Who we are', [
  'Lucidkonnect is operated by [registered company name], registration number [number], of [registered office], Ghana (“Lucidkonnect”, “we”).',
  'You can contact us through Messages in your account, or at [support email] and [support phone].',
]];
const PRIVACY = ['Your information', [
  'We use your information to run your account, arrange services, take payments, prevent fraud, keep people safe and meet legal duties. We handle it under the Data Protection Act, 2012 (Act 843).',
  'We share only what each person needs for their part of the job. Messages sent through Lucidkonnect may be reviewed by authorised staff for support, safety and disputes.',
  'You may ask to see or correct your information. We keep records for as long as the law or an open dispute requires.',
]];
const CHANGES = ['Changes to these terms', [
  'We will normally give at least 14 days’ notice of an important change. Urgent legal, safety or security changes may take effect sooner.',
  'If you do not agree to a change, you may close your account before it takes effect. Jobs already agreed and money already owed are not affected.',
]];
const DISPUTES = ['Disputes and law', [
  'Tell us about a problem first, with the request number, so that we can try to resolve it. If it is not resolved within 14 days, both sides may agree to mediation in Accra.',
  'The laws of the Republic of Ghana apply, and the courts of Ghana may decide a dispute. Nothing here stops anyone reporting a matter to the authorities or asking a court for urgent help.',
  'If a court finds one term invalid, the other terms continue. A delay in using a right does not give it up.',
]];
const FAIR_LIMITS = 'Nothing in these terms removes a right or a liability that the law does not allow to be removed. This includes liability for fraud and wilful misconduct.';

export const TERMS = {
  client: { title: 'Client terms', summary: 'For people who request a service through Lucidkonnect.', sections: [
    COMPANY,
    ['What Lucidkonnect does', [
      'We are a marketplace. We receive your request, choose a suitable provider, arrange an inspection and coordinate messages and payment.',
      'Providers are independent. They carry out the work and are responsible for its quality, their tools, their staff and any damage they cause. They are not our employees or agents.',
      'We check providers in proportion to the risk of the work. A check or badge is not a guarantee of skill, safety, insurance or legal compliance.',
    ]],
    ['Your account and requests', [
      'You must be at least 18 and give true, complete information. Keep your password and codes private. You are responsible for what is done through your account unless you told us it was misused.',
      'Describe the work honestly, including any known danger. Sending a request does not guarantee that we will find a provider. We may decline or close a request that is unsafe, unlawful or not feasible.',
    ]],
    ['Visits and access', [
      'You must own the property or have permission for the work. Provide safe access, protect valuables and keep children, animals and other people away from the work area.',
      'Ask for the inspector’s Lucidkonnect ID before you let them in. You may refuse entry to anyone who cannot show it.',
      'An inspection describes what could reasonably be seen on the day. It is not a full survey and does not guarantee that there are no hidden faults.',
    ]],
    ['Prices and payment', [
      'A budget range you give is guidance only. We will show you the bill, including our charge, before you pay. Extra work needs your approval before it starts, except where urgent action is needed to protect life or prevent serious damage.',
      'Pay only through a method that Lucidkonnect shows you, and ask for a receipt. Do not pay a provider or inspector privately. We cannot protect or refund a payment made outside Lucidkonnect, except where we are at fault or the law says otherwise.',
      'You must pay for work that was properly done. If you dispute part of a bill, tell us which part and why, and pay the part you accept.',
    ]],
    ['Keeping the work on Lucidkonnect', [
      'Send messages through Lucidkonnect. Do not ask a provider or inspector for private contact details, or give them yours, except where we arrange it for the visit.',
      'For [12 months] after we introduce a provider, do not arrange paid work with them outside Lucidkonnect without our written agreement. If you do, we may close your account and claim the fee we reasonably lost.',
    ]],
    ['Cancelling', [
      'You may cancel without charge until a provider accepts the job. After that, we may charge reasonable costs already incurred, such as an inspection visit, if we showed you the charge before you agreed to it. Current charge: [amount or method].',
      'We or a provider may cancel or stop work that is unsafe. We will tell you and discuss the next step.',
    ]],
    ['If something goes wrong', [
      'Check the work and tell us about a problem within [7 days] of completion, or as soon as you could reasonably have noticed it. Give us and the provider a fair chance to inspect it and put it right.',
      'After looking at the evidence, the result may be a correction, a price change, a refund or no change. We will explain the decision.',
      'Report injury, theft, threats or serious damage at once. Contact the emergency services first if anyone is in danger.',
    ]],
    ['Our responsibility to you', [
      'We are responsible for loss caused by our own negligence or breach of these terms. As far as the law allows, we are not responsible for a provider’s independent acts, for faults that already existed, for information you did not give us, or for indirect loss such as lost profit.',
      'As far as the law allows, our total liability for one request is limited to [amount approved by the lawyer and insurer].',
      'You are responsible for loss you cause us, a provider or an inspector through false information, unsafe premises, misuse of the service or a breach of these terms.',
      FAIR_LIMITS,
    ]],
    ['Suspending or closing your account', [
      'Treat everyone with respect. We may limit or close an account for fraud, abuse, threats, non-payment or a serious safety concern. Except in urgent cases, we will tell you why and let you reply first. You may appeal within 14 calendar days.',
    ]],
    PRIVACY, CHANGES, DISPUTES,
  ] },

  provider: { title: 'Service provider terms', summary: 'For independent people and businesses who carry out the work.', sections: [
    COMPANY,
    ['Our relationship', [
      'You are an independent provider, not an employee, partner or agent of Lucidkonnect. You cannot make promises, admit fault, agree refunds or speak for us.',
      'We do not guarantee a minimum number of jobs, hours or earnings. You may decline a job before you accept it, and you may work for other customers.',
      'You pay for your own tools, transport, staff, permits, insurance and taxes unless we agree something else in writing. The law decides your legal status, whatever these terms call it.',
    ]],
    ['Joining and checks', [
      'You must be at least 18 and give true information about your identity, address, experience, licences and payment details. We may check it, and we may ask for more.',
      'Safety-sensitive work, such as electrical work, is not available to you until we have verified the right qualification or licence.',
      'Tell us at once if a licence or insurance expires, or if anything else affects your right to work. A badge is not our guarantee of your work, and you must not present it as one.',
      'We may refuse or limit an application that is incomplete, cannot be verified or shows a real safety, fraud or legal risk.',
    ]],
    ['Accepting and doing a job', [
      'Before you accept, you see the job description and general area. We give you the address only after the inspection, when we ask you to go.',
      'Once you accept, you must attend on time and do the agreed work with reasonable skill and care. Tell us at once if you are delayed or cannot attend.',
      'Do not send someone else, or use a subcontractor, unless we have approved them. You are responsible for anyone you bring.',
      'Do not start extra work, or change the price or materials, until we confirm that the client has agreed. The only exception is urgent action to protect life or prevent serious damage.',
      'Stop work that is unsafe and tell us. Stopping for a genuine safety reason will not count against you.',
    ]],
    ['Quality and putting things right', [
      'Use suitable, genuine materials. Protect the client’s property and leave the work area safe and tidy.',
      'If work is incomplete or faulty, you must cooperate quickly and correct it. Depending on the evidence, the result may be a repair, repeat work, a price change or a refund from your share.',
    ]],
    ['Fees and payment', [
      'Our commission is [percentage] of [the labour charge or the full bill], with a minimum of [amount]. We show the commission and your share before you accept a price.',
      'We pay undisputed amounts within [number] days after the client’s payment clears. If part of a bill is disputed, we may hold only that part while we look into it.',
      'All client payments go through a method that Lucidkonnect approves. Do not ask for or accept private payments, tips given as a condition of service, or undisclosed charges. If we ask you to receive cash, record it the same day.',
      'We may deduct only our agreed fees, refunds you are responsible for and other amounts that you agreed to or the law allows. We will show each deduction, and you may challenge it.',
    ]],
    ['Client details and direct dealing', [
      'Use a client’s address and information only for the job. Do not copy, share or keep it afterwards, unless the law requires you to.',
      'Do not ask for the client’s phone number or email, or give them yours. Send every message through Lucidkonnect.',
      'For [12 months] after a job, do not offer or accept paid work from a client we introduced, outside Lucidkonnect, without our written agreement. This does not apply to clients you can show you already had.',
      'Take photos only when the job needs them and the client agrees. Do not publish them without separate permission.',
      'Report a lost phone, or any possible leak of client information, within 24 hours.',
    ]],
    ['Conduct and safety', [
      'Be honest and respectful. Theft, violence, harassment, discrimination, bribery, false records, fake reviews and working under the influence of alcohol or drugs are not allowed.',
      'Follow the safety rules for your trade and use protective equipment. Report injury, theft, damage, threats or a near miss at once.',
      'Keep any insurance the law requires, or that we tell you is needed for your type of work. We do not insure you unless we say so in writing.',
    ]],
    ['Responsibility for loss', [
      'You are responsible for your work, your staff and your equipment, and for claims that arise from them.',
      'As far as the law allows, you must cover claims, direct losses and reasonable legal costs that we suffer because of your fraud, misconduct, negligence, serious breach of these terms or misuse of client information. This does not apply to the part that we caused.',
      'As far as the law allows, we are not responsible for your lost profit or lost business, or for times when the website is unavailable.',
      FAIR_LIMITS,
    ]],
    ['Warnings, suspension and leaving', [
      'We may limit your account while we look into a real safety, fraud, quality or legal concern. Except in urgent cases, we will tell you the concern and let you reply before a final decision.',
      'The result may be advice, a warning, a limit on some services, suspension or closure. You may appeal within 14 calendar days. Where possible, someone else will review it.',
      'Either side may end this agreement with 14 days’ notice. For a serious breach that can be put right, we will normally give 7 days to correct it. We may end it at once for fraud, serious misconduct or danger.',
      'When you leave, finish or hand over accepted jobs, return property and stop using our name. We will pay undisputed amounts that we owe you.',
    ]],
    ['Our name and website', [
      'You may use our name and logo only in ways we approve. You allow us to show your approved profile, service descriptions and work photos while you have an account.',
    ]],
    PRIVACY, CHANGES, DISPUTES,
  ] },

  inspector: { title: 'Inspector terms', summary: 'For field inspectors who visit a site before the work.', sections: [
    COMPANY,
    ['Your role', [
      'You visit the site, record what you find, say whether the work is feasible and safe, and meet the provider there.',
      'If you are a Lucidkonnect employee, your employment agreement and staff policies also apply, and they come first where they differ. If you are independent, these terms do not make you an employee, and we do not guarantee a number of visits.',
      'We may check your identity, experience and references before we give you any visits. You must be at least 18.',
    ]],
    ['Before and during a visit', [
      'Set a visit time as soon as you can, arrive on time, and show your Lucidkonnect ID before you enter.',
      'Inspect only what the job needs. Do not enter private areas without permission, and do not do the repair work yourself.',
      'Do not take a safety risk. Leave if a place is unsafe, and tell us at once. Refusing unsafe work in good faith will not count against you.',
      'Stay until the provider arrives when we ask you to, and tell us if they do not come.',
    ]],
    ['Your report', [
      'Write an honest and complete report from what you saw yourself. Say clearly what you could not check.',
      'Do not write the client’s name, phone number or private details in the report, because the provider will read it.',
      'Tell us before a visit if you know the client or provider, or could gain from the result. You must not inspect a job for yourself, a relative or your own business.',
    ]],
    ['Money, gifts and private work', [
      'Do not collect money unless we have asked you to in writing for that visit. If we have, record it and hand it over the same day.',
      'Do not accept gifts, commission or payment from a client or provider. Do not recommend or arrange work outside Lucidkonnect.',
      'If we agree a fee for each visit, it is [amount or method], paid within [number] days.',
    ]],
    ['Client information', [
      'You see the client’s address and phone number only so that you can make the visit. Do not share them with the provider or anyone else, and do not keep them afterwards.',
      'Take only the photos the report needs, with the client’s agreement. Do not post or share them.',
      'Report a lost phone, or any possible leak of information, within 24 hours.',
    ]],
    ['Conduct and responsibility', [
      'Be respectful and professional. Theft, bribery, false reports, harassment, violence and working under the influence of alcohol or drugs are not allowed.',
      'Do not make promises, agree prices or admit fault for Lucidkonnect.',
      'You are responsible for loss you cause through negligence, misconduct or a breach of these terms, as far as the law allows. An honest mistake made with proper care will be treated fairly.',
      FAIR_LIMITS,
    ]],
    ['Suspension and leaving', [
      'We may stop your access while we look into a serious concern. Except in urgent cases, we will tell you why and let you reply. An independent inspector may appeal within 14 calendar days.',
      'An independent inspector, or Lucidkonnect, may end this agreement with 14 days’ notice, or at once for serious misconduct or danger. Return your ID and any property, and delete client information.',
    ]],
    PRIVACY, CHANGES, DISPUTES,
  ] },
};
