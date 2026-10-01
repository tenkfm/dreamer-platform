/**
 * The only studies and books an article may cite. Each entry says what the work
 * actually shows, so a claim is never pinned on a source that does not make it.
 * `scripts/check-articles.mjs` refuses a `sources` line that is not one of these.
 */
export const SOURCES: { cite: string; about: string }[] = [
  {
    cite: 'Aserinsky, E., & Kleitman, N. (1953). Regularly occurring periods of eye motility, and concomitant phenomena, during sleep. Science, 118(3062), 273-274.',
    about: 'Discovery of REM sleep; people woken from it usually report vivid dreams.',
  },
  {
    cite: 'Hobson, J. A., & McCarley, R. W. (1977). The brain as a dream state generator: An activation-synthesis hypothesis of the dream process. American Journal of Psychiatry, 134(12), 1335-1348.',
    about:
      'Activation-synthesis: brainstem activity in REM, which the forebrain weaves into a story.',
  },
  {
    cite: 'Revonsuo, A. (2000). The reinterpretation of dreams: An evolutionary hypothesis of the function of dreaming. Behavioral and Brain Sciences, 23(6), 877-901.',
    about: 'Threat simulation theory: dreams rehearse threat perception and avoidance.',
  },
  {
    cite: 'Walker, M. P., & van der Helm, E. (2009). Overnight therapy? The role of sleep in emotional brain processing. Psychological Bulletin, 135(5), 731-748.',
    about:
      'Review: REM sleep processes emotional memories, keeping the memory while softening its emotional charge.',
  },
  {
    cite: 'van der Helm, E., Yao, J., Dutt, S., Rao, V., Saletin, J. M., & Walker, M. P. (2011). REM sleep depotentiates amygdala activity to previous emotional experiences. Current Biology, 21(23), 2029-2032.',
    about:
      'After a night with REM sleep, amygdala reactivity to emotional images seen the day before was lower.',
  },
  {
    cite: 'Wamsley, E. J., Tucker, M., Payne, J. D., Benavides, J. A., & Stickgold, R. (2010). Dreaming of a learning task is associated with enhanced sleep-dependent memory consolidation. Current Biology, 20(9), 850-855.',
    about:
      'People who dreamed about a virtual maze task during a nap improved on it much more than those who did not.',
  },
  {
    cite: 'Wamsley, E. J., & Stickgold, R. (2011). Memory, sleep and dreaming: Experiencing consolidation. Sleep Medicine Clinics, 6(1), 97-108.',
    about:
      'Review: dreams reflect memory processing during sleep, mixing fragments of recent and older memories.',
  },
  {
    cite: 'Schredl, M., & Hofmann, F. (2003). Continuity between waking activities and dream activities. Consciousness and Cognition, 12(2), 298-308.',
    about: 'Continuity hypothesis: waking activities and concerns show up in dream content.',
  },
  {
    cite: 'Schredl, M. (2018). Researching Dreams: The Fundamentals. Palgrave Macmillan.',
    about:
      'Textbook on dream research methods and findings: recall, content, continuity, nightmares.',
  },
  {
    cite: 'Malinowski, J. E., & Horton, C. L. (2014). Evidence for the preferential incorporation of emotional waking-life experiences into dreams. Dreaming, 24(1), 18-31.',
    about:
      'Emotionally intense waking experiences are more likely to appear in dreams than neutral ones.',
  },
  {
    cite: 'Domhoff, G. W. (2003). The Scientific Study of Dreams: Neural Networks, Cognitive Development, and Content Analysis. American Psychological Association.',
    about:
      'Dream content is consistent within a person over time and reflects their concerns and relationships.',
  },
  {
    cite: 'Domhoff, G. W. (2018). The Emergence of Dreaming: Mind-Wandering, Embodied Simulation, and the Default Network. Oxford University Press.',
    about:
      'Dreaming as embodied simulation linked to the default network, akin to intense mind-wandering.',
  },
  {
    cite: 'Hall, C. S., & Van de Castle, R. L. (1966). The Content Analysis of Dreams. Appleton-Century-Crofts.',
    about:
      'The standard coding system for dream content (characters, emotions, misfortunes, aggression) and its norms.',
  },
  {
    cite: 'Nielsen, T. A., Zadra, A. L., Simard, V., Saucier, S., Stenstrom, P., Smith, C., & Kuiken, D. (2003). The typical dreams of Canadian university students. Dreaming, 13(4), 211-235.',
    about:
      'Survey of 55 typical dream themes; being chased, falling, school, sex and teeth falling out are among the commonest.',
  },
  {
    cite: 'Rozen, N., & Soffer-Dudek, N. (2018). Dreams of teeth falling out: An empirical investigation of physiological and psychological correlates. Frontiers in Psychology, 9, 1812.',
    about:
      'Teeth dreams were linked to dental irritation on waking (e.g. clenching), less clearly to psychological distress.',
  },
  {
    cite: 'Cartwright, R., Young, M. A., Mercer, P., & Bears, M. (1998). Role of REM sleep and dream variables in the prediction of remission from depression. Psychiatry Research, 80(3), 249-255.',
    about:
      'People going through divorce whose dreams engaged with the ex-spouse and its feelings were more likely to be in remission from depression a year later.',
  },
  {
    cite: 'Krakow, B., Hollifield, M., Johnston, L., Koss, M., Schrader, R., Warner, T. D., et al. (2001). Imagery rehearsal therapy for chronic nightmares in sexual assault survivors with posttraumatic stress disorder: A randomized controlled trial. JAMA, 286(5), 537-545.',
    about:
      'Rewriting a nightmare while awake and rehearsing the new version reduced nightmares in a randomized trial.',
  },
  {
    cite: 'Levin, R., & Nielsen, T. A. (2007). Disturbed dreaming, posttraumatic stress disorder, and affect distress: A review and neurocognitive model. Psychological Bulletin, 133(4), 482-528.',
    about:
      'Review and model of nightmares: failures of fear extinction during dreaming; affect distress drives nightmare suffering.',
  },
  {
    cite: 'American Academy of Sleep Medicine. (2014). International Classification of Sleep Disorders (3rd ed.). American Academy of Sleep Medicine.',
    about:
      'Clinical definitions: nightmare disorder (REM, remembered) vs sleep terrors (deep NREM, usually not remembered), sleep paralysis.',
  },
  {
    cite: 'Sharpless, B. A., & Barber, J. P. (2011). Lifetime prevalence rates of sleep paralysis: A systematic review. Sleep Medicine Reviews, 15(5), 311-315.',
    about:
      'Sleep paralysis is common: a meaningful minority of the general population has had it at least once.',
  },
  {
    cite: 'Siclari, F., Baird, B., Perogamvros, L., Bernardi, G., LaRocque, J. J., Riedner, B., et al. (2017). The neural correlates of dreaming. Nature Neuroscience, 20(6), 872-878.',
    about:
      'Dreaming happens in both REM and NREM sleep; a posterior "hot zone" of the cortex tracks dreaming.',
  },
  {
    cite: 'Aspy, D. J. (2016). Is dream recall underestimated by retrospective measures and enhanced by keeping a logbook? An empirical investigation. Consciousness and Cognition, 42, 181-203.',
    about:
      'People recall more dreams in a logbook than they estimate in questionnaires; keeping a log increases recall.',
  },
  {
    cite: 'Eichenlaub, J.-B., Nicolas, A., Daltrozzo, J., Redouté, J., Costes, N., & Ruby, P. (2014). Resting brain activity varies with dream recall frequency between subjects. Neuropsychopharmacology, 39(7), 1594-1602.',
    about:
      'High dream recallers show different resting brain activity (temporo-parietal junction, medial prefrontal cortex).',
  },
  {
    cite: 'Schwitzgebel, E. (2002). Why did we think we dreamed in black and white? Studies in History and Philosophy of Science, 33(4), 649-660.',
    about:
      'Mid-20th-century reports of black-and-white dreaming tracked black-and-white media; most people today report colour.',
  },
  {
    cite: 'Murzyn, E. (2008). Do we only dream in colour? A comparison of reported dream colour in younger and older adults with different experiences of black and white media. Consciousness and Cognition, 17(4), 1228-1237.',
    about:
      'Older adults who grew up with black-and-white TV report more black-and-white dreams than younger adults.',
  },
  {
    cite: 'LaBerge, S. (1985). Lucid Dreaming. Jeremy P. Tarcher.',
    about:
      'Classic book on lucid dreaming, including lab verification by eye-movement signals and the MILD technique.',
  },
  {
    cite: 'Voss, U., Holzmann, R., Tuin, I., & Hobson, J. A. (2009). Lucid dreaming: A state of consciousness with features of both waking and non-lucid dreaming. Sleep, 32(9), 1191-1200.',
    about: 'Lucid dreaming shows increased frontal activity compared with ordinary REM dreaming.',
  },
  {
    cite: 'Stumbrys, T., Erlacher, D., Schädlich, M., & Schredl, M. (2012). Induction of lucid dreams: A systematic review of evidence. Consciousness and Cognition, 21(3), 1456-1475.',
    about:
      'Systematic review of lucid dream induction: some techniques show promise, none works reliably for everyone.',
  },
  {
    cite: 'Baird, B., Mota-Rolim, S. A., & Dresler, M. (2019). The cognitive neuroscience of lucid dreaming. Neuroscience & Biobehavioral Reviews, 100, 305-323.',
    about:
      'Review of the neuroscience of lucid dreaming, its induction methods and open questions.',
  },
  {
    cite: 'Konkoly, K. R., Appel, K., Chabani, E., Mangiaruga, A., Gott, J., Mallett, R., et al. (2021). Real-time dialogue between experimenters and dreamers during REM sleep. Current Biology, 31(7), 1417-1427.',
    about:
      'Lucid dreamers answered simple questions from researchers during REM sleep using eye movements.',
  },
  {
    cite: 'Soffer-Dudek, N. (2020). Are lucid dreams good for us? Are we asking the right question? A call for caution in lucid dream research. Frontiers in Neuroscience, 13, 1423.',
    about:
      'Lucid dreaming may have downsides for some people (sleep disruption, blurred boundaries); caution with induction.',
  },
  {
    cite: 'Freud, S. (1900). The Interpretation of Dreams.',
    about:
      'Dreams as disguised wish fulfilment; the start of modern dream interpretation, not supported in its specifics by research.',
  },
  {
    cite: 'Jung, C. G. (1964). Man and His Symbols. Doubleday.',
    about:
      'Jung’s view of dreams as compensating the conscious attitude, with personal and collective symbols.',
  },
  {
    cite: 'Hill, C. E. (1996). Working with Dreams in Psychotherapy. Guilford Press.',
    about: 'A structured method of exploring dreams in therapy (exploration, insight, action).',
  },
  {
    cite: 'Pesant, N., & Zadra, A. (2004). Working with dreams in therapy: What do we know and what should we do? Clinical Psychology Review, 24(5), 489-512.',
    about:
      'Review: dream work in therapy can increase insight and engagement; evidence is promising but limited.',
  },
  {
    cite: 'Zadra, A., & Stickgold, R. (2021). When Brains Dream: Exploring the Science and Mystery of Sleep. W. W. Norton.',
    about:
      'NEXTUP model: dreaming explores weak, unexpected associations between memories to make sense of possibilities.',
  },
  {
    cite: 'Barrett, D. (2001). The Committee of Sleep. Crown.',
    about: 'How dreams have contributed to creative and problem-solving insight; dream incubation.',
  },
  {
    cite: 'Wright, S. T., Kerr, C. W., Doroszczuk, N. M., Kuszczak, S. M., Hang, P. C., & Luczkiewicz, D. L. (2014). The impact of dreams of the deceased on bereavement: A survey of hospice caregivers. American Journal of Hospice and Palliative Medicine, 31(2), 132-138.',
    about:
      'Most bereaved caregivers who dreamed of the deceased found the dreams comforting and meaningful.',
  },
];

export const SOURCE_CITES = new Set(SOURCES.map((s) => s.cite));
