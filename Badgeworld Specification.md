Badgeworld Specification

## Overview
A fun, configurable system to allow me to set challenges for a child and have them achieve them earning badges and rewards.

## Badges
At the heart of the system is the earning of badges. Badges are earned for a variety of pre-configured things which happen offline. When the child completes a task we will open the app together and collect a badge.

Badges will be ranked into three levels:
Level 1 Badge - the lowest achievement, receives a cool animation, x of these counts toward a Level 2 badge
Level 2 Badge - the intermediate achievement, won with x level 1 badges or awarded for a more significant achievement directly, a more impressive animation
Level 3 Badge - the highest achievement, won with x level 2 badges, a huge celebratory animation

Badges are arranged into categories which must all be configurable through an admin tool (below). Other attributes of each badge is:

- An icon (image and colour)
- A name
- How you earn this description
- A selected animation (from a library of pre-built animations)
- Badge type: daily (can only be earned x times per day) or perennial (can be earned anytime)

## Rewards
Rewards are configured based on the number of badges earned of a particular category. Conceptually the model is x number of badges of type y = reward z.

Each reward will be made up of:

- An icon (image and colour)
- A reward name
- How you earn this description

As soon as the requisite number of badges are earned the reward is unlocked with great fanfare. When the reward is given a further action marks the reward as "delivered" so that we can keep track of what he's earned and what he's due.

### Reward Tracker

A screen on the app will show a progress board of how many badges have been earned in each category and how many to go before a reward is unlocked, as well as where rewards have been earned.

## Admin tool

The admin tool will have the following features, and must only be accessible with a passcode

1. Configure categories - setup a list of categories in which badges belong
2. Configure badges - badges defined in each category. This must include choosing and icon and badge colour
3. Configure rewards - setup which rewards are earned for which number of badges of which type e.g. 5 x level 1 badges = y reward. This must include choosing and icon and badge colour
4. Generate icons and animations - where appropriate a link to Claude to generate icons and animations is provided. These are generated once and then stored on the system

## Format

This will be a web app that is accessed on an iPad. There will be two interfaces (i.e. 2 webapps)

1. The child view - where he can just look at the leaderboard and see the badges he's earned and rewards he's working toward
2. The parent view - accessed via a passcode (a simple 5 digit number) which provides the ability to award badges and also link into the admin tool


