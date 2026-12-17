# Sample memos

Three memos for real Fulton County homes, exactly as the app wrote them (real county, HUD and Census data; the memo written by the model and checked by the critic), produced by `npm run eval:samples` on 2026-12-16. They contain no parcel owner names.

| Memo | Asking price used | Review result |
| --- | --- | --- |
| [836 Ponce De Leon Ter NE](atlanta.md), Atlanta | $450,000 | Ended with the review warning after 3 attempts |
| [405 Cadeleigh Ct](johns-creek.md), Johns Creek | $535,000 | Passed (2 attempts) |
| [900 Magnolia Blossom Ct](south-fulton.md) | $1,150,000 (its 2024 sale price) | Ended with the review warning after 3 attempts |

The warning is shown at the top of those memos, as designed: when the critic is still not satisfied after the retries, the memo is shown with what failed instead of being hidden. Bedrooms were set to 3 where the county record has none. In the memos, "the owner" means the person who runs the app and approved its default assumptions, not the property's owner.

One edit after saving: the HUD source link was changed from HUD's key-protected data address to HUD's public page, which a reader can open. Nothing else was edited.
