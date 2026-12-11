# Expanded case studies (issue #69)

Filip approved the text on 11. 12. 2026 16:16. `pnpm seed:case-study-sections` reads `copy.md`.

- Part 1 is Czech, part 2 is English. Each part has the shared sections (`### 1.`) and the case studies (`### 2.`).
- Shared sections: three short sections (`####` heading and one paragraph), then the related task pages as a list of links. They go to the global `case-study-common`, once for all case studies.
- Case studies: a `####` heading that starts with the customer, then two `#####` sections: Průběh / Process and Technika / Technology. They go to the fields `process` and `technique`.
- The seed never writes `problem`, `solution` or `result`. Those fields keep the approved v2 texts (live since 9. 12. 2026). The page shows all five sections in the order problem, solution, process, result, technique.
- The draft had marks for missing facts. Filip did not supply the facts, so the marks were removed. Do not add numbers that are not in this file.
