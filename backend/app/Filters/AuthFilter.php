<?php

namespace App\Filters;

use App\Libraries\Auth;
use CodeIgniter\Filters\FilterInterface;
use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;

/** Rejects API calls that do not carry a valid bearer token. */
class AuthFilter implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null)
    {
        if (Auth::resolve($request->getHeaderLine('Authorization')) === null) {
            return service('response')->setStatusCode(401)->setJSON([
                'message' => 'Authentication required.',
                'code'    => 'unauthenticated',
            ]);
        }

        return null;
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
        return $response;
    }
}
