# GitHub reads

Keep the linked Project lookup and use its URL to distinguish memberships
even when two owners use the same Project number. Select Kind, Priority,
Size and Status by name for both reads. Page through Project items for
ready, up to the existing 500-item limit. Keep the existing searches for
eligibility and ranking.

For waves, use bounded batches of numbered aliases. Read back in the
requested order and keep repository labels on blockers. Only the GitHub
adapter supplies this internal method. Other providers keep sequential
item reads. A failed batch fails the command before placement.

Check the query shapes in the stand-in and measure them against GitHub.
Each ready page holds up to 100 items. Stop after five pages at most.
A wave batch holds up to 50 distinct issues.
