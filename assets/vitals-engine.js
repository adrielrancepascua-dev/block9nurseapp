/**
 * NursePath vital-signs interpretation engine (shared by the current app and v3).
 * Pure: takes the entered values, returns the interpretation model that
 * window.renderInterpretation (assets/interpretation-content.js) displays.
 * Moved out of js/script-4.js unchanged apart from reading values from `input`.
 * Requires assets/interpretation-content.js for the wording.
 */
(function (global) {
    'use strict';

    // Same parsing as the form fields: blank or non-numeric means "not entered".
    function readVitalField(value, asFloat) {
        const raw = value == null ? '' : String(value).trim();
        if (raw === '' || !Number.isFinite(Number(raw))) return { entered: false, n: null };
        const n = asFloat ? parseFloat(raw) : parseInt(raw, 10);
        if (!Number.isFinite(n)) return { entered: false, n: null };
        return { entered: true, n: n };
    }

    function ixText(id) {
        const pack = global.NursePathInterpretation;
        return pack && typeof pack.text === 'function' ? pack.text(id) : '';
    }

    function ixFill(id, map) {
        const pack = global.NursePathInterpretation;
        return pack && typeof pack.fill === 'function' ? pack.fill(id, map) : '';
    }

    function joinReasons(reasons) {
        return reasons.filter(Boolean).join('; ');
    }

    /**
     * input: { sys, dia, temp, hr, rr, age, pregnancies } as entered (strings or numbers),
     * plus { sex: ''|'female'|'male', conditions: 'none'|..., pregnant: 'no'|'yes' }.
     * Returns { ok: false, reason } when no vital is entered, else { ok: true, result, summary }.
     */
    function analyze(input) {
        input = input || {};
        const sysField = readVitalField(input.sys, false);
        const diaField = readVitalField(input.dia, false);
        const tempField = readVitalField(input.temp, true);
        const hrField = readVitalField(input.hr, false);
        const rrField = readVitalField(input.rr, false);
        const ageField = readVitalField(input.age, true);
        const pregCountField = readVitalField(input.pregnancies, false);
        const sys = sysField.n;
        const dia = diaField.n;
        const temp = tempField.n;
        const hr = hrField.n;
        const rr = rrField.n;
        const age = ageField.n;
        const sysOn = sysField.entered;
        const diaOn = diaField.entered;
        const tempOn = tempField.entered;
        const hrOn = hrField.entered;
        const rrOn = rrField.entered;
        const ageOn = ageField.entered;
        const pregnant = input.pregnant || 'no';
        const conditions = input.conditions || 'none';
        const sex = input.sex || '';
        const notEntered = ixText('notEntered') || 'not entered';

        if (!sysOn && !diaOn && !tempOn && !hrOn && !rrOn) {
            return { ok: false, reason: 'missing_inputs' };
        }

        const abnormalFindings = [];
        const interpretations = [];
        const actions = [];
        const flags = [];
        let severityScore = 0;

        // Fleming 2011 Web Tables 4 and 5. Half-open bands: age 8 is 8–12 years, not 6–8.
        function flemingRow(ageYears) {
            const rows = [
                { max: 0.25, label: '0–3 months', hr: [107, 181], rr: [25, 66] },
                { max: 0.5, label: '3–6 months', hr: [104, 175], rr: [24, 64] },
                { max: 0.75, label: '6–9 months', hr: [98, 168], rr: [23, 61] },
                { max: 1, label: '9–12 months', hr: [93, 161], rr: [22, 58] },
                { max: 1.5, label: '12–18 months', hr: [88, 156], rr: [21, 53] },
                { max: 2, label: '18–24 months', hr: [82, 149], rr: [19, 46] },
                { max: 3, label: '2–3 years', hr: [76, 142], rr: [18, 38] },
                { max: 4, label: '3–4 years', hr: [70, 136], rr: [17, 33] },
                { max: 6, label: '4–6 years', hr: [65, 131], rr: [17, 29] },
                { max: 8, label: '6–8 years', hr: [59, 123], rr: [16, 27] },
                { max: 12, label: '8–12 years', hr: [52, 115], rr: [14, 25] },
                { max: 15, label: '12–15 years', hr: [47, 108], rr: [12, 23] },
                { max: 18, label: '15–18 years', hr: [43, 104], rr: [11, 22] }
            ];
            if (!(ageYears >= 0) || ageYears >= 18) return null;
            for (let i = 0; i < rows.length; i++) {
                if (ageYears < rows[i].max) return rows[i];
            }
            return null;
        }
        const fleming = ageOn ? flemingRow(age) : null;
        // 2017 AAP Table 3: ages 1 to <13. At or above 140/90 is stage 2 without height. Lower readings need a height percentile.
        const bpUnder13 = ageOn && age < 13;
        const isOlderAdult = ageOn && age >= 65;
        const hasComorbidity = conditions && conditions !== 'none';
        const hrLow = 60;
        const hrHigh = 100;
        const rrLow = 12;
        const rrHigh = 20;
        let bpUnstaged = false;

        function boundSentence(field, value, direction, bound) {
            return ixFill('flag.sentence', { field: field, value: value, direction: direction, bound: bound });
        }

        function pushFlag(label, sentences) {
            const list = sentences.filter(Boolean);
            if (!list.length) return null;
            const flag = { label: label, sentences: list, reason: list.join(' ') };
            flags.push(flag);
            return flag;
        }

        let bpFlag = null;
        if (sysOn || diaOn) {
            const bpSentences = [];
            if (sysOn && sys < 40) bpSentences.push(boundSentence('Systolic', sys + ' mmHg', 'below', '40 mmHg'));
            if (sysOn && sys > 300) bpSentences.push(boundSentence('Systolic', sys + ' mmHg', 'above', '300 mmHg'));
            if (diaOn && dia < 20) bpSentences.push(boundSentence('Diastolic', dia + ' mmHg', 'below', '20 mmHg'));
            if (diaOn && dia > 200) bpSentences.push(boundSentence('Diastolic', dia + ' mmHg', 'above', '200 mmHg'));
            if (sysOn && diaOn && !(dia < sys)) bpSentences.push(ixFill('flag.dbpOrderSentence', { dia: dia, sys: sys }));
            if (sysOn && diaOn) {
                const pulsePressure = sys - dia;
                if (pulsePressure > 80) bpSentences.push(boundSentence('Pulse pressure', pulsePressure + ' mmHg', 'above', '80 mmHg'));
                if (pulsePressure < 15) bpSentences.push(boundSentence('Pulse pressure', pulsePressure + ' mmHg', 'below', '15 mmHg'));
            }
            bpFlag = pushFlag('Blood pressure', bpSentences);
            const pair = (sysOn && diaOn) ? (sys + '/' + dia) : (sysOn ? (sys + '/—') : ('—/' + dia));
            if (bpUnder13 && age < 1) {
                bpUnstaged = true;
                interpretations.push({ text: ixFill('bp.under1', { pair: pair }), flag: bpFlag, rank: 0 });
            } else if (bpUnder13 && ((sysOn && sys >= 140) || (diaOn && dia >= 90))) {
                interpretations.push({ text: ixFill('pattern.bpPedsStage2', { pair: pair }), flag: bpFlag, rank: 2 });
                abnormalFindings.push('stage2_bp');
                severityScore += 3;
                actions.push(ixText('action.bpPedsStage2'));
            } else if (bpUnder13) {
                bpUnstaged = true;
                interpretations.push({ text: ixFill('bp.under13', { pair: pair }), flag: bpFlag, rank: 0 });
            } else if ((sysOn && sys > 180) || (diaOn && dia > 120)) {
                interpretations.push({ text: ixFill('pattern.bpCrisis', { pair: pair }), flag: bpFlag, rank: 2 });
                abnormalFindings.push('critical_bp');
                severityScore += 4;
                actions.push(ixText('action.bpCrisis'));
            } else if ((sysOn && sys >= 140) || (diaOn && dia >= 90)) {
                interpretations.push({ text: ixFill('pattern.bpStage2', { pair: pair }), flag: bpFlag, rank: 2 });
                abnormalFindings.push('stage2_bp');
                severityScore += 3;
                actions.push(ixText('action.bpStage2'));
            } else if ((sysOn && sys >= 130) || (diaOn && dia >= 80)) {
                interpretations.push({ text: ixFill('pattern.bpStage1', { pair: pair }), flag: bpFlag, rank: 1 });
                abnormalFindings.push('stage1_bp');
                severityScore += 2;
                actions.push(ixText('action.bpStage1'));
            } else if (sysOn && diaOn && sys >= 120 && dia < 80) {
                interpretations.push({ text: ixFill('pattern.bpElevated', { pair: pair }), flag: bpFlag, rank: 1 });
                abnormalFindings.push('elevated_bp');
                severityScore += 1;
            } else if ((sysOn && sys < 90) || (diaOn && dia < 60)) {
                interpretations.push({ text: ixFill('pattern.bpLow', { pair: pair }), flag: bpFlag, rank: 1 });
                abnormalFindings.push('low_bp');
                severityScore += 2;
                actions.push(ixText('action.bpLow'));
            } else if (sysOn && diaOn) {
                interpretations.push({ text: ixFill('pattern.bpInRange', { pair: pair }), flag: bpFlag, rank: 0 });
            } else if (sysOn) {
                interpretations.push({ text: ixFill('pattern.bpSysOnly', { sys: sys, missing: notEntered }), flag: bpFlag, rank: 0 });
            } else {
                interpretations.push({ text: ixFill('pattern.bpDiaOnly', { dia: dia, missing: notEntered }), flag: bpFlag, rank: 0 });
            }
        } else {
            interpretations.push({ text: ixFill('pattern.bpMissing', { missing: notEntered }), flag: null, rank: 0 });
        }

        let tempFlag = null;
        if (tempOn) {
            const tempSentences = [];
            if (temp < 30) tempSentences.push(boundSentence('Temperature', temp.toFixed(1) + '°C', 'below', '30°C'));
            if (temp > 43) tempSentences.push(boundSentence('Temperature', temp.toFixed(1) + '°C', 'above', '43°C'));
            tempFlag = pushFlag('Temperature', tempSentences);
            const tempLabel = temp.toFixed(1);
            if (temp >= 39.5) {
                interpretations.push({ text: ixFill('pattern.tempHigh', { temp: tempLabel }), flag: tempFlag, rank: 1 });
                abnormalFindings.push('high_fever');
                severityScore += 3;
                actions.push(ixText('action.feverHigh'));
            } else if (temp >= 38.0) {
                interpretations.push({ text: ixFill('pattern.tempFever', { temp: tempLabel }), flag: tempFlag, rank: 1 });
                abnormalFindings.push('fever');
                severityScore += 2;
            } else if (temp >= 37.5) {
                interpretations.push({ text: ixFill('pattern.tempLowGrade', { temp: tempLabel }), flag: tempFlag, rank: 1 });
                abnormalFindings.push('low_fever');
                severityScore += 1;
            } else if (temp < 35.0) {
                interpretations.push({ text: ixFill('pattern.tempHypo', { temp: tempLabel }), flag: tempFlag, rank: 1 });
                abnormalFindings.push('hypothermia');
                severityScore += 3;
                actions.push(ixText('action.hypothermia'));
            } else {
                interpretations.push({ text: ixFill('pattern.tempInRange', { temp: tempLabel }), flag: tempFlag, rank: 0 });
            }
        } else {
            interpretations.push({ text: ixFill('pattern.tempMissing', { missing: notEntered }), flag: null, rank: 0 });
        }

        let hrFlag = null;
        if (hrOn) {
            const hrSentences = [];
            if (hr < 20) hrSentences.push(boundSentence('Heart rate', hr + ' bpm', 'below', '20 bpm'));
            if (hr > 300) hrSentences.push(boundSentence('Heart rate', hr + ' bpm', 'above', '300 bpm'));
            hrFlag = pushFlag('Heart rate', hrSentences);
            if (fleming) {
                const low = fleming.hr[0];
                const high = fleming.hr[1];
                const place = hr > high ? 'above' : (hr < low ? 'below' : 'inside');
                interpretations.push({
                    text: ixFill('pattern.hrPeds', { hr: hr, place: place, band: fleming.label, low: low, high: high }),
                    flag: hrFlag,
                    rank: place === 'inside' ? 0 : 2
                });
                if (place !== 'inside') {
                    abnormalFindings.push(place === 'above' ? 'tachy' : 'brady');
                    severityScore += 2;
                    actions.push(ixText('action.hrPeds'));
                }
            } else if (hr > hrHigh + 20) {
                interpretations.push({ text: ixFill('pattern.hrMarked', { hr: hr }), flag: hrFlag, rank: 2 });
                abnormalFindings.push('severe_tachy');
                severityScore += 3;
                actions.push(ixText('action.hrMarked'));
            } else if (hr > hrHigh) {
                interpretations.push({ text: ixFill('pattern.hrTachy', { hr: hr }), flag: hrFlag, rank: 1 });
                abnormalFindings.push('tachy');
                severityScore += 2;
            } else if (hr < hrLow - 10) {
                interpretations.push({ text: ixFill('pattern.hrBrady', { hr: hr }), flag: hrFlag, rank: 1 });
                abnormalFindings.push('brady');
                severityScore += 2;
                actions.push(ixText('action.hrBrady'));
            } else {
                interpretations.push({ text: ixFill('pattern.hrInRange', { hr: hr }), flag: hrFlag, rank: 0 });
            }
        } else {
            interpretations.push({ text: ixFill('pattern.hrMissing', { missing: notEntered }), flag: null, rank: 0 });
        }

        let rrFlag = null;
        if (rrOn) {
            const rrSentences = [];
            if (rr < 4) rrSentences.push(boundSentence('Respiratory rate', rr + '/min', 'below', '4/min'));
            if (rr > 60) rrSentences.push(boundSentence('Respiratory rate', rr + '/min', 'above', '60/min'));
            rrFlag = pushFlag('Respiratory rate', rrSentences);
            if (fleming) {
                const low = fleming.rr[0];
                const high = fleming.rr[1];
                const place = rr > high ? 'above' : (rr < low ? 'below' : 'inside');
                interpretations.push({
                    text: ixFill('pattern.rrPeds', { rr: rr, place: place, band: fleming.label, low: low, high: high }),
                    flag: rrFlag,
                    rank: place === 'inside' ? 0 : 2
                });
                if (place !== 'inside') {
                    abnormalFindings.push(place === 'above' ? 'tachypnea' : 'bradypnea');
                    severityScore += 2;
                    actions.push(ixText('action.rrPeds'));
                }
            } else if (rr > rrHigh + 10) {
                interpretations.push({ text: ixFill('pattern.rrSevere', { rr: rr }), flag: rrFlag, rank: 2 });
                abnormalFindings.push('severe_tachypnea');
                severityScore += 3;
                actions.push(ixText('action.rrSevere'));
            } else if (rr > rrHigh) {
                interpretations.push({ text: ixFill('pattern.rrTachy', { rr: rr }), flag: rrFlag, rank: 1 });
                abnormalFindings.push('tachypnea');
                severityScore += 2;
            } else if (rr < rrLow) {
                interpretations.push({ text: ixFill('pattern.rrBrady', { rr: rr }), flag: rrFlag, rank: 1 });
                abnormalFindings.push('bradypnea');
                severityScore += 2;
                actions.push(ixText('action.rrLow'));
            } else {
                interpretations.push({ text: ixFill('pattern.rrInRange', { rr: rr }), flag: rrFlag, rank: 0 });
            }
        } else {
            interpretations.push({ text: ixFill('pattern.rrMissing', { missing: notEntered }), flag: null, rank: 0 });
        }

        if (fleming && hrOn && hr > fleming.hr[1] && tempOn && temp >= 38.0) {
            interpretations.push({ text: ixFill('pattern.tachyFever', {}), flag: null, rank: 1 });
            severityScore += 1;
        } else if (!fleming && hrOn && (hr > hrHigh || hr > 100) && tempOn && temp >= 38.0) {
            interpretations.push({ text: ixFill('pattern.tachyFever', {}), flag: null, rank: 1 });
            severityScore += 1;
        }
        if (fleming && rrOn && rr > fleming.rr[1] && tempOn && temp >= 38.0) {
            interpretations.push({ text: ixFill('pattern.rrFever', {}), flag: null, rank: 1 });
            severityScore += 1;
        } else if (!fleming && rrOn && (rr > rrHigh || rr > 20) && tempOn && temp >= 38.0) {
            interpretations.push({ text: ixFill('pattern.rrFever', {}), flag: null, rank: 1 });
            severityScore += 1;
        }

        if (isOlderAdult) severityScore += 1;
        if (pregnant === 'yes' && ((sysOn && sys >= 140) || (diaOn && dia >= 90))) severityScore += 1;
        if (hasComorbidity) severityScore += 1;

        const enteredCount = (sysOn && diaOn ? 1 : 0) + (tempOn ? 1 : 0) + (hrOn ? 1 : 0) + (rrOn ? 1 : 0);
        const vitalTotal = 4;
        const setIncomplete = enteredCount < vitalTotal;
        const incompleteLabel = ixFill('incomplete', { n: enteredCount, m: vitalTotal });

        function indexFor(score, findings) {
            if (score >= 10 || findings.includes('critical_bp') || findings.includes('severe_tachypnea')) return 4;
            if (score >= 7) return 3;
            if (score >= 4) return 2;
            if (score >= 1) return 1;
            return 0;
        }
        const priorityIndex = indexFor(severityScore, abnormalFindings);

        const ranked = interpretations.slice().sort(function (a, b) { return b.rank - a.rank; });
        const leadRow = ranked.find(function (row) { return row.rank > 0; }) || ranked.find(function (row) { return row.text.indexOf(notEntered) === -1; }) || ranked[0];
        let lead = leadRow ? leadRow.text : '';
        let leadFlag = leadRow && leadRow.flag ? leadRow.flag : null;

        const considerations = [];
        if (priorityIndex >= 3) {
            considerations.push(ixText('escalate'));
            considerations.push(ixText('recheckSet'));
        }
        actions.forEach(function (action) {
            if (action && considerations.indexOf(action) === -1) considerations.push(action);
        });
        if (conditions === 'asthma' && (abnormalFindings.includes('tachypnea') || abnormalFindings.includes('severe_tachypnea'))) {
            considerations.push(ixText('asthmaTachypnea'));
        }
        considerations.push(ixText('spo2Reminder'));

        const context = [];
        if (ageOn) context.push(ixFill('context.age', { age: age }));
        if (sex === 'female' || sex === 'male') context.push(ixFill('context.sex', { sex: sex }));
        if (pregnant === 'yes') context.push(ixText('context.pregnant'));
        if (pregnant === 'yes' && pregCountField.entered) context.push(ixFill('context.pregnancies', { n: pregCountField.n }));
        if (pregnant === 'yes' && ((sysOn && sys >= 160) || (diaOn && dia >= 110))) {
            context.push(ixText('pregnancySevere'));
        } else if (pregnant === 'yes' && ((sysOn && sys >= 140) || (diaOn && dia >= 90))) {
            context.push(ixText('pregnancyHypertension'));
        }
        if (hasComorbidity) {
            const conditionLabels = {
                hypertension: 'Hypertension',
                diabetes: 'Diabetes',
                asthma: 'Asthma',
                copd: 'COPD',
                ckd: 'Chronic kidney disease',
                multiple: 'Multiple conditions'
            };
            context.push(ixFill('context.condition', { name: conditionLabels[conditions] || conditions }));
        }

        const conditionLabels = {
            hypertension: 'Hypertension',
            diabetes: 'Diabetes',
            asthma: 'Asthma',
            copd: 'COPD',
            ckd: 'Chronic kidney disease',
            multiple: 'Multiple conditions'
        };
        const conditionPoint = hasComorbidity ? 1 : 0;
        const olderPoint = isOlderAdult ? 1 : 0;
        const pregnancyPoint = (pregnant === 'yes' && ((sysOn && sys >= 140) || (diaOn && dia >= 90))) ? 1 : 0;
        const shifts = [];
        function noteShift(point, name) {
            if (!point) return false;
            const without = indexFor(severityScore - point, abnormalFindings);
            if (without === priorityIndex) return false;
            shifts.push(ixFill('how.severityPoint', {
                name: name,
                from: ixText('priority.' + without + '.text'),
                to: ixText('priority.' + priorityIndex + '.text')
            }));
            return true;
        }
        const conditionChanged = noteShift(conditionPoint, conditionLabels[conditions] || 'Condition');
        const olderChanged = noteShift(olderPoint, 'Older age');
        const pregnancyChanged = noteShift(pregnancyPoint, 'Pregnancy');
        const noted = [];
        if (ageOn && !fleming && !olderChanged) noted.push('age');
        if (sex === 'female' || sex === 'male') noted.push('sex');
        if (pregnant === 'yes' && !pregnancyChanged) noted.push('pregnancy');
        if (hasComorbidity && !conditionChanged) noted.push('condition');
        const howParts = [];
        if (fleming) howParts.push(ixFill('how.fleming', { band: fleming.label }));
        if (fleming && age < 0.25) howParts.push(ixText('how.flemingNewborn'));
        shifts.forEach(function (line) { if (line) howParts.push(line); });
        if (noted.length) howParts.push(noted.join(', ') + ' ' + ixText('how.noted'));
        let howDerived = howParts.join(' ');
        if (!howDerived) howDerived = ixText('how.noted');

        const referenceLabel = (fleming && bpUnder13)
            ? (ixText('ref.peds') || 'Pediatric centile reference')
            : (fleming
                ? (ixText('ref.fleming') || 'Fleming 2011 centiles')
                : (ixText('ref.adult') || 'adult reference'));
        const inputs = [];
        if (sysOn && diaOn) inputs.push('BP ' + sys + '/' + dia + ' mmHg');
        else if (sysOn) inputs.push('Systolic ' + sys + ' mmHg; diastolic ' + notEntered);
        else if (diaOn) inputs.push('Diastolic ' + dia + ' mmHg; systolic ' + notEntered);
        else inputs.push('BP ' + notEntered);
        inputs.push(tempOn ? ('Temp ' + temp.toFixed(1) + '°C') : ('Temp ' + notEntered));
        inputs.push(hrOn ? ('HR ' + hr + ' bpm') : ('HR ' + notEntered));
        inputs.push(rrOn ? ('RR ' + rr + '/min') : ('RR ' + notEntered));

        const quietPartial = setIncomplete && priorityIndex === 0 && !bpUnstaged;
        let priority;
        let incomplete = '';
        let meaning = (priorityIndex === 1 && abnormalFindings.length === 0)
            ? ixText('meaning.severityOnly')
            : ixText('meaning.' + priorityIndex);
        if (quietPartial) {
            priority = { icon: '', text: incompleteLabel, neutral: true };
            lead = ixText('partial.noConcerns');
            leadFlag = null;
            meaning = ixText('partial.noConcerns');
        } else if (bpUnstaged && priorityIndex === 0) {
            const unstagedLead = interpretations.filter(function (row) {
                return row.text.indexOf('2017 AAP') !== -1;
            })[0];
            const unstagedText = unstagedLead ? unstagedLead.text : ixText('bp.under13');
            priority = {
                icon: '',
                text: setIncomplete ? incompleteLabel : unstagedText,
                neutral: true
            };
            lead = unstagedText;
            leadFlag = null;
            meaning = unstagedText;
        } else {
            priority = {
                icon: ixText('priority.' + priorityIndex + '.icon'),
                text: ixText('priority.' + priorityIndex + '.text'),
                neutral: false
            };
            if (setIncomplete) incomplete = incompleteLabel;
        }
        const result = {
            priority: priority,
            incomplete: incomplete,
            lead: lead,
            leadFlag: leadFlag,
            interpretation: ranked,
            considerations: considerations.filter(Boolean),
            context: context,
            meaning: meaning,
            howDerived: howDerived,
            disclaimer: ixText('disclaimer'),
            inputs: inputs,
            referenceLabel: referenceLabel,
            flags: flags
        };
        return {
            ok: true,
            result: result,
            summary: {
                ok: true,
                priority: priority.text,
                findings_count: interpretations.length,
                recommendation_count: considerations.length,
                has_comorbidity: conditions !== 'none',
                pregnant: pregnant
            }
        };
    }

    global.NursePathVitals = { analyze: analyze, readVitalField: readVitalField };
})(typeof window !== 'undefined' ? window : globalThis);
