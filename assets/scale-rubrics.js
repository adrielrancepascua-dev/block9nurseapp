/**
 * Bedside score rubrics (APGAR, Braden, GCS) shared by the current app and v3.
 * Moved out of js/script-4.js unchanged. Scoring math is in assets/clinical-calculators.js.
 */
(function (global) {
    'use strict';
    const APGAR_RUBRIC = [
        {
            id: 'appearance',
            letter: 'A',
            short: 'Appearance',
            name: 'Appearance (Color)',
            hint: 'Skin color of the newborn',
            options: [
                { value: 2, label: 'Completely pink', desc: 'Entire body pink, good perfusion.' },
                { value: 1, label: 'Acrocyanosis', desc: 'Body pink with blue hands and feet, common at 1 minute.' },
                { value: 0, label: 'Blue / pale', desc: 'Central cyanosis or pallor, needs support.' }
            ]
        },
        {
            id: 'pulse',
            letter: 'P',
            short: 'Pulse',
            name: 'Pulse (Heart rate)',
            hint: 'Count apical HR for 1 full minute when possible',
            options: [
                { value: 2, label: '> 100 bpm', desc: 'Strong HR above 100.' },
                { value: 1, label: '< 100 bpm', desc: 'HR present but under 100.' },
                { value: 0, label: 'Absent', desc: 'No detectable heartbeat.' }
            ]
        },
        {
            id: 'grimace',
            letter: 'G',
            short: 'Grimace',
            name: 'Grimace (Reflex irritability)',
            hint: 'Response to suction or mild stimulus',
            options: [
                { value: 2, label: 'Cry / sneeze / cough', desc: 'Vigorous response to stimulus.' },
                { value: 1, label: 'Grimace only', desc: 'Facial grimace without strong cry.' },
                { value: 0, label: 'No response', desc: 'No reflex to stimulus.' }
            ]
        },
        {
            id: 'activity',
            letter: 'A',
            short: 'Activity',
            name: 'Activity (Muscle tone)',
            hint: 'Watch flexion and movement',
            options: [
                { value: 2, label: 'Active motion', desc: 'Well-flexed with active movement.' },
                { value: 1, label: 'Some flexion', desc: 'Some flexion of extremities.' },
                { value: 0, label: 'Limp / flaccid', desc: 'No tone, a floppy newborn.' }
            ]
        },
        {
            id: 'respiration',
            letter: 'R',
            short: 'Respiration',
            name: 'Respiration',
            hint: 'Effort and cry quality',
            options: [
                { value: 2, label: 'Good cry / strong effort', desc: 'Strong cry, good respiratory effort.' },
                { value: 1, label: 'Slow / irregular / weak cry', desc: 'Weak, gasping, or irregular respirations.' },
                { value: 0, label: 'Absent', desc: 'No breathing effort.' }
            ]
        }
    ];

    const BRADEN_RUBRIC = [
        {
            id: 'sensory',
            short: 'Sensory',
            name: 'Sensory Perception',
            hint: 'Ability to respond meaningfully to pressure-related discomfort',
            options: [
                { value: 4, label: 'No impairment', desc: 'Feels and reports pain/discomfort normally.' },
                { value: 3, label: 'Slightly limited', desc: 'Responds to verbal commands; cannot always communicate discomfort.' },
                { value: 2, label: 'Very limited', desc: 'Responds only to pain; cannot communicate discomfort well.' },
                { value: 1, label: 'Completely limited', desc: 'Unresponsive or limited ability to feel pain over most of body.' }
            ]
        },
        {
            id: 'moisture',
            short: 'Moisture',
            name: 'Moisture',
            hint: 'Degree to which skin is exposed to moisture',
            options: [
                { value: 4, label: 'Rarely moist', desc: 'Skin usually dry; linen changed routinely.' },
                { value: 3, label: 'Occasionally moist', desc: 'Extra linen change about once a day.' },
                { value: 2, label: 'Very moist', desc: 'Often damp; linen changed at least once per shift.' },
                { value: 1, label: 'Constantly moist', desc: 'Skin almost always moist from perspiration/urine, etc.' }
            ]
        },
        {
            id: 'activity',
            short: 'Activity',
            name: 'Activity',
            hint: 'Degree of physical activity',
            options: [
                { value: 4, label: 'Walks frequently', desc: 'Walks outside room at least twice a day.' },
                { value: 3, label: 'Walks occasionally', desc: 'Walks short distances with/without help; spends most of shift in bed/chair.' },
                { value: 2, label: 'Chairfast', desc: 'Ability to walk severely limited; cannot bear own weight.' },
                { value: 1, label: 'Bedfast', desc: 'Confined to bed.' }
            ]
        },
        {
            id: 'mobility',
            short: 'Mobility',
            name: 'Mobility',
            hint: 'Ability to change and control body position',
            options: [
                { value: 4, label: 'No limitations', desc: 'Makes major and frequent position changes independently.' },
                { value: 3, label: 'Slightly limited', desc: 'Makes frequent though slight changes independently.' },
                { value: 2, label: 'Very limited', desc: 'Makes occasional slight changes; unable to make frequent major changes alone.' },
                { value: 1, label: 'Completely immobile', desc: 'Does not make even slight position changes without assistance.' }
            ]
        },
        {
            id: 'nutrition',
            short: 'Nutrition',
            name: 'Nutrition',
            hint: 'Usual food intake pattern',
            options: [
                { value: 4, label: 'Excellent', desc: 'Eats most of every meal; never refuses; eats protein sources.' },
                { value: 3, label: 'Adequate', desc: 'Eats over half of most meals; occasional supplement.' },
                { value: 2, label: 'Probably inadequate', desc: 'Rarely eats a complete meal; only about 1/2 of food offered.' },
                { value: 1, label: 'Very poor', desc: 'Never finishes a meal; little protein; NPO / clear liquids often.' }
            ]
        },
        {
            id: 'friction',
            short: 'Friction',
            name: 'Friction & Shear',
            hint: 'Scored 1–3 only',
            options: [
                { value: 3, label: 'No apparent problem', desc: 'Moves in bed/chair independently; sufficient muscle strength.' },
                { value: 2, label: 'Potential problem', desc: 'Moves feebly or requires minimum assistance; skin may slide against sheets.' },
                { value: 1, label: 'Problem', desc: 'Requires moderate to max assist; frequent sliding / friction.' }
            ]
        }
    ];

    const GCS_RUBRIC = [
        {
            id: 'eye',
            key: 'eye',
            short: 'Eye',
            name: 'Eye Opening (E)',
            hint: 'Best eye response',
            options: [
                { value: 4, label: 'Spontaneous', desc: 'Opens eyes on own.' },
                { value: 3, label: 'To speech', desc: 'Opens to voice.' },
                { value: 2, label: 'To pain', desc: 'Opens only to pain.' },
                { value: 1, label: 'None', desc: 'No eye opening.' }
            ]
        },
        {
            id: 'verbal',
            key: 'verbal',
            short: 'Verbal',
            name: 'Verbal Response (V)',
            hint: 'Best verbal response',
            options: [
                { value: 5, label: 'Oriented', desc: 'Knows person/place/time.' },
                { value: 4, label: 'Confused', desc: 'Converses but confused.' },
                { value: 3, label: 'Inappropriate words', desc: 'Random words, no conversation.' },
                { value: 2, label: 'Incomprehensible sounds', desc: 'Moaning / groaning only.' },
                { value: 1, label: 'None', desc: 'No verbal response.' },
                { value: 'NT', label: 'Unable to assess', desc: 'Intubated or otherwise cannot speak. Chart VT. Do not score this as 1.' }
            ]
        },
        {
            id: 'motor',
            key: 'motor',
            short: 'Motor',
            name: 'Motor Response (M)',
            hint: 'Best motor response',
            options: [
                { value: 6, label: 'Obeys commands', desc: 'Follows instructions.' },
                { value: 5, label: 'Localizes pain', desc: 'Purposeful movement toward pain.' },
                { value: 4, label: 'Withdraws from pain', desc: 'Pulls away from pain.' },
                { value: 3, label: 'Abnormal flexion', desc: 'Decorticate posturing.' },
                { value: 2, label: 'Extension', desc: 'Decerebrate posturing.' },
                { value: 1, label: 'None', desc: 'No motor response.' }
            ]
        }
    ];

    global.NursePathScales = { apgar: APGAR_RUBRIC, braden: BRADEN_RUBRIC, gcs: GCS_RUBRIC };
})(typeof window !== 'undefined' ? window : globalThis);
