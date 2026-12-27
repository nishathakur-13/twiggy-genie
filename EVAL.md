# Eval results

Model: gemini-3.5-flash-lite · intents run: 25

| Metric | Value |
|---|---|
| Task success | 22/25 |
| Constraint violations | 0 |
| Average tool calls | 3.4 |
| Average time per task | 10.0 s |
| Tokens (input / output) | 252950 / 3651 |
| Cost | ₹0 (free tier) |

## Failures

- #6 "order from Spice House 7, whatever they recommend": no order preview
- #15 "chicken biryani for two": no order preview
- #20 "a dessert under 150": no order preview

## Failure analysis

The score above is unchanged. All three failures are cases where the agent placed no preview, with no constraint violation.
I checked each against the dataset:

- **#6:** no restaurant called "Spice House 7" exists (only Spice House 64 and 94, both in Hyderabad). The agent said it was not found.
- **#15:** no open Delhi restaurant has a chicken biryani. The agent said it was unavailable.
- **#20:** no safe dessert under ₹150 was found in Mumbai. The agent said so and offered something else.

So the scorer is stricter than the intent: it expects a preview even when nothing matches.

**Change made after this run:** #6 showed that search could not look up a restaurant by name. `search_restaurants` now
accepts `restaurant_name`, and Genie does not switch restaurants without asking.

