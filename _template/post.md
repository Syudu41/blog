---
title: {{TITLE}}
subtitle: {{SUBTITLE}}
tags: {{TAGS}}
date: {{DATE}}
draft: true
---

<!--
Write the post below in Markdown, then convert it: ask Claude to "convert this post"
(or run: python3 tools/md2post.py build <post-folder>). Comments like this one are dropped.

  ## Section heading            ### Smaller heading
  **bold**  *italic*  `code`  [link](https://…)
  $w_{t+1}$                     inline math (LaTeX)
  $$\bar w = \sum_k w_k$$       display math, on its own line
  - item / 1. item              lists
  | Model  | Accuracy |         table; the second row sets alignment
  |--------|---------:|         (---: right, :---: center)
  | FedAvg |     91.2 |
  \$5                           a dollar sign (a bare $ starts math)
  > **Note:** text              tinted side-note box
  > text                        quotation
  ![Alt text](plot.png "Caption")    image (put plot.png in this folder)
  A claim.[^1]                  footnote; anywhere below:  [^1]: The note.
  A claim [@mcmahan2017].       citation; anywhere below:  [@mcmahan2017]: B. McMahan et al. Title. *Venue*, 2017.

  A figure to build, on its own or inside a scroll section. Describe it in plain words:
  ```figure fedavg-round
  What it shows, and what changes at each step.
  ```

  A scroll section: the figure stays pinned while each paragraph is one step.
  :::scroll
  ```figure fedavg-round
  Description.
  ```
  First paragraph (step 1).

  Second paragraph (step 2).
  :::

draft: true keeps the post off the homepage and README while you write; you can still
preview it. Delete that line (and set date: to the publish day) when it's ready.
When revising later, add  updated: YYYY-MM-DD  to the front matter.
-->

First paragraph.

## First section

Text.
