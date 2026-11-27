<?php

namespace App\Controllers;

use App\Libraries\Clock;

/** The system clock (Cameroon time), used by the registration form as the default reception time. */
class TimeController extends ApiController
{
    public function now()
    {
        return $this->ok(['now' => Clock::now(), 'timezone' => Clock::TIMEZONE]);
    }
}
