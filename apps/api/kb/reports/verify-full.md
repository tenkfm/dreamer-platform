# Second pass over the cards (full)

Prompt `kb-findings-verify/v2`, model `gemini-3.8-flash`.

| keep | fix | drop | papers failed this run |
| ---- | --- | ---- | ---------------------- |
| 1872 | 594 | 20   | 0                      |

## Fixed (first 15)

- The text states that 60.6% was the proportion of dreams from males, not the proportion of patients. In addition, the finding is specifically about male dreamers with ALS.
  - before: In a study of individuals with ALS, men showed a reduced presence of friends, bodily elements, aggression, friendly interactions, and sexual content in their dreams, alongside an increase in family members, self-initiated aggression, and familiar settings compared to standard normative samples.
  - after: In a study of individuals with ALS, men showed a reduced presence of friends, bodily elements, aggression, friendly interactions, and sexual content in their dreams, alongside an increase in family members, self-initiated aggression, and familiar settings compared to standard normative samples.
- The paper notes that 39.4% referred to the proportion of dreams collected from females, not the patient count, and the finding applies to female dreamers with ALS.
  - before: In women diagnosed with ALS, dream reports exhibited a decreased presence of friends, aggressive elements, friendly interactions, sexual content, and misfortune, while showing an increased presence of animal themes compared to general norms.
  - after: In women diagnosed with ALS, dream reports exhibited a decreased presence of friends, aggressive elements, friendly interactions, sexual content, and misfortune, while showing an increased presence of animal themes compared to general norms.
- The text states 'cognitive activities' were uncommon, not 'complex thinking'.
  - before: Affective relationships and hostile interactions with an enemy were reported in both dream narratives and recent waking life stories among young adults, whereas cognitive activities were rare in both.
  - after: Affective relationships and hostile interactions with an enemy were reported in both dream narratives and recent waking life stories among young adults, whereas cognitive activities were rare in both.
- Text says 'experiences overseas', not specifically 'combat experiences'.
  - before: Canadian male soldiers who served in Afghanistan reported more dream themes related to war and overseas combat experiences than civilian men of similar age.
  - after: Canadian male soldiers who served in Afghanistan reported more dream imagery relating to war and their experiences overseas than civilian men of similar age.
- Remove country detail ('Finland') that is not in the text.
  - before: During the sixth week of the COVID-19 lockdown, over half of surveyed respondents reported sleeping more, while over a quarter reported increases in night awakenings and nightmares compared to before the pandemic.
  - after: During the sixth week of the COVID-19 lockdown, over half of surveyed respondents reported sleeping more, while over a quarter reported increases in night awakenings and nightmares compared to before the pandemic.
- The paper specifies an increase in perceived stress rather than general stress levels, and dream-association networks rather than bad dreams specifically.
  - before: Higher levels of self-reported stress during lockdown were linked to more accentuated word-association networks in bad dreams.
  - after: An increase in self-reported perceived stress during lockdown was linked to more accentuated dream-association networks.
- The population sums the two separate datasets (15,245 and 12,841) into 28,086, which is an unstated total sum.
  - before: In a large analysis of dream reports, recalled dream colors did not simply mirror waking vision, but aligned with general perceptual and emotional processes.
  - after: In a large analysis of dream reports, recalled dream colors did not simply mirror waking vision, but aligned with general perceptual and emotional processes.
- The text does not state that the study took place in the United States.
  - before: In a qualitative study of hospice homecare patients, end-of-life dreams and visions were found to cover a broad spectrum of waking life experiences, including interpersonal interactions, emotional reflection, daily activities, and specific locations.
  - after: In a qualitative study of hospice homecare patients, end-of-life dreams and visions were found to cover a broad spectrum of waking life experiences, including interpersonal interactions, emotional reflection, daily activities, and specific locations.
- The text specifies Taegu area, not South Korea explicitly, and refers to earliest memories rather than specifying childhood memories.
  - before: Aggression themes were found to occur more frequently in dreams than in earliest childhood memories across clinical and control groups.
  - after: Aggression themes were found to occur more frequently in dreams than in earliest memories across clinical and control groups.
- The text specifies Taegu area rather than South Korea explicitly.
  - before: In people diagnosed with schizophrenia, men had higher frequencies of active and intense aggressive themes in dreams, whereas women had higher frequencies of frustrated dependency themes.
  - after: In people diagnosed with schizophrenia, men had higher frequencies of active and intense aggressive themes in dreams, whereas women had higher frequencies of frustrated dependency themes.
- The text states the themes were related to transsexuality, not specifically transition.
  - before: In a qualitative study of three transgender individuals, dream themes included confusion surrounding physical and mental identity, self-doubt, and interpersonal conflicts related to their transition.
  - after: In a qualitative study of three transgender individuals, dream themes included confusion between mental and physical identity, doubts, and interpersonal conflicts related to transsexuality.
- Hedge dropped - the text states that differences 'may reflect' cultural differences between Eastern and Western cultures, not that they definitely did.
  - before: Dream reports from Iranian college students showed overall similarity to normative American, Indian, and Japanese findings, alongside some cross-cultural differences that reflected Eastern versus Western patterns.
  - after: Dream reports from Iranian college students showed overall similarity to normative American, Indian, and Japanese findings, alongside some cross-cultural differences that may reflect Eastern versus Western patterns.
- The text does not state that Westchester is in the United States, so specifying the country adds an unmentioned detail.
  - before: In a study of high school students, depressed adolescents reported dreams where events and outcomes were controlled significantly more by outside forces or other people rather than themselves compared to non-depressed peers.
  - after: In a study of high school students, depressed adolescents reported dreams where events and outcomes were controlled significantly more by outside forces or other people rather than themselves compared to non-depressed peers.
- The text does not state that the study took place in the USA.
  - before: Depressed patients in psychoanalytic psychotherapy reported a significantly higher proportion of unpleasant dreams featuring themes of rejection, disappointment, or injury compared to nondepressed patients.
  - after: Depressed patients in psychoanalytic psychotherapy reported a significantly higher proportion of unpleasant dreams featuring themes of rejection, disappointment, or injury compared to nondepressed patients.
- The text does not mention the participant's gender or country (Germany).
  - before: In a analysis of a single individual's 30-year dream log, cold weather elements like snow, ice, and hail were found to occur less frequently over time.
  - after: In an analysis of a single individual's 30-year dream log, cold weather elements like snow, ice, and hail were found to occur less frequently over time.

## Dropped (first 15)

- The provided text only outlines the study aim and methodology; it does not report any actual results or specific themes found.
  - before: In a qualitative study of bereaved parents in Pakistan, dreams about their deceased child commonly featured recurring themes that reflected their personal grieving process and religious, cultural, or psychological beliefs.
- The text only states that most hypotheses were supported without specifying which specific findings occurred regarding frequency and intensity of threatening events.
  - before: Palestinian children exposed to trauma reported more frequent and intense threatening events in their dreams compared to nontraumatized peers, supporting the idea that dreams simulate real-life threats.
- The paper actually states that mean annual nightmare frequency from logs was 'only 65% as high among college student controls', meaning college students logged fewer nightmares, not older adults.
  - before: Healthy older adults logged substantially fewer nightmares and were far less likely to report having a problem with nightmares compared to college students.
- The abstract outlines the study rationale and states that exposure therapy should be considered, but does not explicitly state that nightmare frequency and intensity were reduced.
  - before: In a case study of a 39-year-old male with posttraumatic stress disorder, exposure therapy targeting a single trauma was followed by reductions in nightmare frequency and intensity.
- The claim focuses on sleep difficulties and PTSD symptom intensity rather than dreams or nightmares.
  - before: In an experimental case study of two individuals with PTSD, combining imagery rehearsal therapy (IRT) with cognitive behavioral therapy was linked to a slight decrease in sleep difficulties and PTSD symptom intensity post-treatment.
- The paper states that scores for both dream attitude factors declined with age, not that dream recall frequency declined with age.
  - before: Positive attitudes toward dream meaning as well as dream recall frequency generally decreased with age, particularly among individuals in their 60s and 70s.
- The claim is about déjà-vu events rather than dreams or dreaming.
  - before: Higher scores on self-reported depression were linked to a higher frequency of experiencing déjà-vu events in a non-clinical group.
- The finding is strictly about REM sleep duration and working memory interference, not about dreams or dreaming experiences.
  - before: Longer REM sleep duration was associated with faster reaction times and greater resilience to negative emotional distractors during a working memory task in young adults.
- The finding is about the relationship between REM sleep duration and mood/fatigue; although lucid dreaming frequency is controlled for/mentioned as not moderating, the core finding is not about dream content or sleep experiences.
  - before: Greater REM sleep duration correlated positively with morning vigor and negatively with fatigue, regardless of how often participants experienced lucid dreams.
- The claim is strictly about sleep architecture (REM sleep proportion) and does not directly relate to dream content, dreams, or sleep-related hallucinations.
  - before: Proportion of REM sleep was found to increase during a period of voluntary social seclusion.
- The text only states that the study attempted to demonstrate this hypothesis, without reporting whether the findings actually supported it.
  - before: Spontaneously recalled home dreams contained significantly higher levels of primary-process thinking, characterized by irrationality and bizarre imagery, compared to laboratory REM dreams.
- The text only presents this as an attempted hypothesis to demonstrate, without reporting any actual results or conclusions.
  - before: Dreams collected from later REM periods during the night showed significantly more primary-process thinking than dreams from earlier REM periods.
- The text cuts off before finishing the sentence ('comforting rather than...'), so the specific comparison to distressing dreams is not substantiated by the provided text fragment.
  - before: In a study of bereaved individuals, dreams featuring deceased persons were reported significantly more often as comforting than distressing.
- The statement that falling dreams symbolize uncertainties and anxieties is background literature/context in the abstract, not a direct empirical finding established by the study's analysis.
  - before: In a qualitative interview study of 15 participants, themes of falling in dreams were associated with feelings of uncertainty, anxiety, and a perceived loss of control.
- The claim focuses exclusively on sleep architecture parameters (sleep efficiency, REM time, REM latency) rather than dreams or dreaming.
  - before: Trauma survivors with sleep complaints showed lower sleep efficiency, reduced total REM time, and delayed REM sleep compared to control subjects.
