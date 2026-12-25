# What is true in Cat Simulator

Each line was checked on 24 December 2026 against the source named with it. Where only the abstract could be read, it says so.

| In the game | Source | What it says, and what to be careful about |
|---|---|---|
| Cats probably cannot taste sugar | [Li et al. 2005, PLoS Genetics](https://journals.plos.org/plosgenetics/article?id=10.1371/journal.pgen.0010003) | The gene for half of the sweet receptor does not work. "Probably" stays: the authors infer the taste from the gene. |
| A slit pupil changes its area 135-fold, ours about 15-fold | [Banks et al. 2015, Science Advances](https://pmc.ncbi.nlm.nih.gov/articles/PMC4643806/) | Stated there with references to earlier work. |
| Light about 5.5 times dimmer | [Kang et al. 2009, Journal of Neurophysiology](https://pmc.ncbi.nlm.nih.gov/articles/PMC2724355/) | The paper says 0.74 log units; 5.5 is our conversion. Only for coarse patterns. People saw finer detail better. |
| 48 Hz to 85 kHz | [Heffner & Heffner 1985, Hearing Research](https://pubmed.ncbi.nlm.nih.gov/4066516/) | Abstract, read through Europe PMC. At 70 dB. |
| Kittens right themselves in the air by about 5 weeks | [Sechzer et al. 1984, Experimental Neurology](https://pubmed.ncbi.nlm.nih.gov/6499990/) | Abstract, read through Europe PMC. |
| Males lean to the left paw, females to the right | [McDowell, Wells & Hepper 2018, Animal Behaviour](https://pureadmin.qub.ac.uk/ws/files/137163922/Animal_Behaviour_Pure.pdf) | One study. A tendency, not a rule. |
| A slow blink may be answered | [Humphrey et al. 2020, Scientific Reports](https://doi.org/10.1038/s41598-020-73426-0) | Read through Europe PMC. That it is friendly is the authors' reading. |
| More active at twilight and around people | [Parker et al. 2022, Animals](https://pmc.ncbi.nlm.nih.gov/articles/PMC9494968/) | It does not say that cats peak at 3 a.m., and neither does the game. |
| A ligament holds the claws in | [Ask Dr. Universe 2025, Washington State University](https://askdruniverse.wsu.edu/2025/10/30/how-do-cats-climb/) | A university's page for the public, not a paper. |
| Why cats push things off tables | None | We found no study that settles it. The game calls its answer a guess. |

## The numbers on the card

Height, time in the air and speed are read from the simulation while the thing falls (`src/bodies.js`), with gravity at
9.81 m/s² and no air resistance. The clock starts when the middle of the thing sinks below where it rested. Something that scrapes along the
edge is therefore a little slower than a free fall from the same height. Prices are made up.

The room the cat sees is a room for people to look at. What a cat sees at night nobody can photograph: it would be blurrier than this
and paler in the reds.
