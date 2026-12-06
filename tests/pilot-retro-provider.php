<?php
/** Test-only mu-plugin reproducing the current theme's PHP mode provider. */
function dendrila_retro_layout_mode(): string
{
    if (is_page('daa-retro-native-one') || is_page('daa-retro-native-owned')) { return 'visitor'; }
    if (is_page('daa-retro-native-two')) { return 'responsive'; }
    return 'fixed';
}

function dendrila_retro_manages_layout_preference(): bool
{
    return is_page('daa-retro-native-owned');
}
