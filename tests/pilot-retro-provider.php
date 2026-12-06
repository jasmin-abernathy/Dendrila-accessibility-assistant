<?php
/** Test-only mu-plugin reproducing the current theme's PHP mode provider. */
function dendrila_retro_layout_mode(): string
{
    if (is_page('daa-retro-native-one')) { return 'visitor'; }
    if (is_page('daa-retro-native-two')) { return 'responsive'; }
    return 'fixed';
}
